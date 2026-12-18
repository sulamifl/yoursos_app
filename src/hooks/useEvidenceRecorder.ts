import { useCallback, useEffect, useRef, useState } from "react";
import {
  isMediaSupported,
  mediaErrorMessage,
} from "../lib/format";
import { saveRecording, type RecordingEntry } from "../lib/recordingsDb";

export type EvidenceStatus = "idle" | "requesting" | "recording" | "saving" | "error";

export interface EvidenceRecorderState {
  status: EvidenceStatus;
  stream: MediaStream | null;
  hasVideo: boolean;
  hasAudio: boolean;
  mimeType: string | null;
  error: string | null;
  startedAt: number | null;
  elapsedMs: number;
}

export interface EvidenceRecorder extends EvidenceRecorderState {
  start: (preferVideo?: boolean) => Promise<void>;
  stop: () => Promise<RecordingEntry | null>;
  setAudioEnabled: (enabled: boolean) => void;
}

interface Options {
  onSaved: (entry: RecordingEntry) => void;
  onError?: (message: string) => void;
  maxDurationMs?: number;
}

const INITIAL_STATE: EvidenceRecorderState = {
  status: "idle",
  stream: null,
  hasVideo: false,
  hasAudio: false,
  mimeType: null,
  error: null,
  startedAt: null,
  elapsedMs: 0,
};

const VIDEO_MIME_TYPES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
];

const AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

export function pickMimeType(hasVideo: boolean): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = hasVideo ? VIDEO_MIME_TYPES : AUDIO_MIME_TYPES;
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // isTypeSupported may throw in unusual environments
    }
  }
  return null;
}

export function useEvidenceRecorder({
  onSaved,
  onError,
  maxDurationMs = 180000,
}: Options): EvidenceRecorder {
  const [state, setState] = useState<EvidenceRecorderState>(INITIAL_STATE);
  const stateRef = useRef<EvidenceRecorderState>(INITIAL_STATE);
  const onSavedRef = useRef(onSaved);
  const onErrorRef = useRef(onError);
  onSavedRef.current = onSaved;
  onErrorRef.current = onError;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const disposedRef = useRef(false);
  const savingRef = useRef(false);
  const waitersRef = useRef<Array<(entry: RecordingEntry | null) => void>>([]);

  const update = useCallback((patch: Partial<EvidenceRecorderState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const clearTimers = useCallback(() => {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }, []);

  const releaseStream = useCallback((stream?: MediaStream | null) => {
    const target = stream ?? streamRef.current;
    target?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
    if (!stream || stream === streamRef.current) streamRef.current = null;
  }, []);

  const resolveWaiters = useCallback((entry: RecordingEntry | null) => {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    waiters.forEach((resolve) => resolve(entry));
  }, []);

  const finalize = useCallback(
    async (runId: number) => {
      if (savingRef.current) return;
      savingRef.current = true;
      clearTimers();

      if (runId !== runIdRef.current || disposedRef.current) {
        releaseStream();
        recorderRef.current = null;
        savingRef.current = false;
        resolveWaiters(null);
        return;
      }

      const endedAt = Date.now();
      const startedAt = startedAtRef.current ?? endedAt;
      const durationMs = Math.max(0, endedAt - startedAt);
      const chunks = chunksRef.current;
      chunksRef.current = [];
      const stream = streamRef.current;
      streamRef.current = null;
      stream?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });

      const hasVideo = stateRef.current.hasVideo;
      const hasAudio = stateRef.current.hasAudio;
      const recorder = recorderRef.current;
      recorderRef.current = null;
      const mimeType =
        recorder?.mimeType || stateRef.current.mimeType || (hasVideo ? "video/webm" : "audio/webm");

      update({ status: "saving", elapsedMs: durationMs, stream: null });

      let entry: RecordingEntry | null = null;
      try {
        if (!chunks.length) throw new Error("Запись не содержит данных");
        const baseType = mimeType.split(";")[0] || mimeType;
        const blob = new Blob(chunks, { type: baseType });
        if (blob.size === 0) throw new Error("Запись получилась пустой");
        entry = await saveRecording({
          kind: hasVideo ? "video" : "audio",
          createdAt: startedAt,
          durationMs,
          mimeType,
          size: blob.size,
          blob,
          label: hasVideo
            ? hasAudio
              ? "Видео и аудио SOS"
              : "Видео SOS"
            : "Аудио SOS",
        });
        if (disposedRef.current) {
          entry = null;
        } else {
          onSavedRef.current(entry);
          update({
            ...INITIAL_STATE,
            status: "idle",
          });
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Не удалось сохранить запись";
        if (!disposedRef.current) {
          update({ ...INITIAL_STATE, status: "error", error: message });
          onErrorRef.current?.(message);
        }
      } finally {
        savingRef.current = false;
        resolveWaiters(entry);
      }
    },
    [clearTimers, releaseStream, resolveWaiters, update],
  );

  const stop = useCallback((): Promise<RecordingEntry | null> => {
    const current = stateRef.current.status;
    if (current === "saving") {
      return new Promise((resolve) => {
        waitersRef.current.push(resolve);
      });
    }
    if (current === "requesting") {
      // Cancel a pending permission request / getUserMedia call.
      runIdRef.current += 1;
      clearTimers();
      recorderRef.current = null;
      releaseStream();
      update({ ...INITIAL_STATE, status: "idle" });
      resolveWaiters(null);
      return Promise.resolve(null);
    }
    if (current !== "recording") return Promise.resolve(null);

    const wait = new Promise<RecordingEntry | null>((resolve) => {
      waitersRef.current.push(resolve);
    });

    // Immediately mark as saving so a second stop() waits for the same result.
    update({ status: "saving" });
    clearTimers();

    const recorder = recorderRef.current;
    const runId = runIdRef.current;
    if (!recorder) {
      void finalize(runId);
      return wait;
    }
    try {
      if (recorder.state !== "inactive") {
        recorder.stop();
      } else {
        void finalize(runId);
      }
    } catch {
      void finalize(runId);
    }
    return wait;
  }, [clearTimers, finalize, releaseStream, resolveWaiters, update]);

  const start = useCallback(
    async (preferVideo = true): Promise<void> => {
      const activeStatus = stateRef.current.status;
      if (activeStatus === "requesting" || activeStatus === "recording" || activeStatus === "saving") {
        return;
      }
      if (!isMediaSupported()) {
        const message = "Браузер не поддерживает запись с камеры и микрофона.";
        update({ ...INITIAL_STATE, status: "error", error: message });
        onErrorRef.current?.(message);
        return;
      }

      disposedRef.current = false;
      const runId = runIdRef.current + 1;
      runIdRef.current = runId;
      chunksRef.current = [];
      clearTimers();
      releaseStream();
      recorderRef.current = null;

      update({
        ...INITIAL_STATE,
        status: "requesting",
      });

      const errors: unknown[] = [];
      let stream: MediaStream | null = null;

      const tryStream = async (constraints: MediaStreamConstraints) => {
        try {
          const result = await navigator.mediaDevices.getUserMedia(constraints);
          if (runId !== runIdRef.current || disposedRef.current) {
            result.getTracks().forEach((track) => track.stop());
            return null;
          }
          return result;
        } catch (error) {
          errors.push(error);
          return null;
        }
      };

      if (preferVideo) {
        stream = await tryStream({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (!stream) {
          stream = await tryStream({ video: true });
        }
      }
      if (!stream) {
        stream = await tryStream({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      }

      if (runId !== runIdRef.current || disposedRef.current) {
        stream?.getTracks().forEach((track) => track.stop());
        return;
      }

      const hasVideo = Boolean(stream && stream.getVideoTracks().length > 0);
      const hasAudio = Boolean(stream && stream.getAudioTracks().length > 0);

      if (!stream || (!hasVideo && !hasAudio)) {
        const first = errors[0];
        const message = first
          ? mediaErrorMessage(first)
          : "Не удалось получить доступ к камере и микрофону.";
        update({ ...INITIAL_STATE, status: "error", error: message });
        onErrorRef.current?.(message);
        return;
      }

      let recorder: MediaRecorder | null = null;
      const mimeType = pickMimeType(hasVideo);
      const options: MediaRecorderOptions = { audioBitsPerSecond: 128000 };
      if (hasVideo) options.videoBitsPerSecond = 1500000;
      if (mimeType) options.mimeType = mimeType;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        try {
          recorder = new MediaRecorder(stream);
        } catch (error) {
          stream.getTracks().forEach((track) => track.stop());
          const message = mediaErrorMessage(error);
          update({ ...INITIAL_STATE, status: "error", error: message });
          onErrorRef.current?.(message);
          return;
        }
      }

      recorderRef.current = recorder;
      streamRef.current = stream;
      chunksRef.current = [];
      const startedAt = Date.now();
      startedAtRef.current = startedAt;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onerror = () => {
        // onstop still fires afterwards; finalize will save whatever was recorded.
      };
      recorder.onstop = () => {
        void finalize(runId);
      };

      try {
        recorder.start(1000);
      } catch (error) {
        releaseStream(stream);
        recorderRef.current = null;
        const message = mediaErrorMessage(error);
        update({ ...INITIAL_STATE, status: "error", error: message });
        onErrorRef.current?.(message);
        return;
      }

      update({
        status: "recording",
        stream,
        hasVideo,
        hasAudio,
        mimeType: recorder.mimeType || mimeType || (hasVideo ? "video/webm" : "audio/webm"),
        error: null,
        startedAt,
        elapsedMs: 0,
      });

      tickRef.current = window.setInterval(() => {
        update({ elapsedMs: Math.max(0, Date.now() - startedAt) });
      }, 250);

      maxTimerRef.current = window.setTimeout(() => {
        void stop();
      }, maxDurationMs);
    },
    [clearTimers, finalize, maxDurationMs, releaseStream, stop, update],
  );

  const setAudioEnabled = useCallback((enabled: boolean) => {
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  useEffect(() => {
    return () => {
      disposedRef.current = true;
      runIdRef.current += 1;
      clearTimers();
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      releaseStream();
      resolveWaiters(null);
    };
  }, [clearTimers, releaseStream, resolveWaiters]);

  return { ...state, start, stop, setAudioEnabled };
}
