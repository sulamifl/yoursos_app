import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AudioLines,
  CheckCircle2,
  Loader2,
  Mic,
  Pause,
  Play,
  Square,
} from "lucide-react";
import type { UserSettings } from "../types";
import {
  formatDuration,
  getSpeechRecognitionCtor,
  isMediaSupported,
  isSpeechRecognitionSupported,
  mediaErrorMessage,
  normalizeSpeech,
} from "../lib/format";
import { pickMimeType } from "../hooks/useEvidenceRecorder";
import { saveRecording, type RecordingEntry } from "../lib/recordingsDb";
import { Button, Input } from "./ui";
import { cn } from "../lib/utils";

type Phase = "idle" | "requesting" | "recording" | "saving" | "saved" | "error";

interface SpeechAlt {
  transcript: string;
}
interface SpeechResult {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechAlt;
}
interface SpeechResultEvent {
  results: ArrayLike<SpeechResult>;
}
interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

const MAX_SAMPLE_MS = 6500;

interface Props {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  onNext: () => void;
  onBack: () => void;
  onSampleSaved: (entry: RecordingEntry) => void;
}

export function VoiceSetupScreen({
  settings,
  updateSettings,
  onNext,
  onBack,
  onSampleSaved,
}: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [recognizedText, setRecognizedText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState<{
    url: string;
    durationMs: number;
    mimeType: string;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const mountedRef = useRef(true);
  const phaseRef = useRef<Phase>("idle");
  const runIdRef = useRef(0);
  const finishingRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const startedAtRef = useRef(0);
  const tickRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const softFinishRef = useRef<number | null>(null);
  const liveTranscriptRef = useRef("");
  const finalTranscriptRef = useRef("");
  const savedUrlRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const settingsRef = useRef(settings);
  const updateSettingsRef = useRef(updateSettings);
  const onSampleSavedRef = useRef(onSampleSaved);
  settingsRef.current = settings;
  updateSettingsRef.current = updateSettings;
  onSampleSavedRef.current = onSampleSaved;

  const setPhaseSafe = useCallback((next: Phase) => {
    phaseRef.current = next;
    if (mountedRef.current) setPhase(next);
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
    if (softFinishRef.current !== null) {
      window.clearTimeout(softFinishRef.current);
      softFinishRef.current = null;
    }
  }, []);

  const stopSpeech = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  }, []);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
    streamRef.current = null;
  }, []);

  const finalizeSample = useCallback(
    async (runId: number, durationMs: number) => {
      if (!mountedRef.current || runId !== runIdRef.current) return;
      releaseStream();
      const chunks = chunksRef.current;
      chunksRef.current = [];
      const recorder = recorderRef.current;
      recorderRef.current = null;
      const mimeType = recorder?.mimeType || "audio/webm";
      const spoken = (finalTranscriptRef.current || liveTranscriptRef.current)
        .replace(/\s+/g, " ")
        .trim();
      const normalized = normalizeSpeech(spoken);
      const codeCandidate = normalized ? normalized.toUpperCase() : "";

      try {
        if (!chunks.length) throw new Error("Запись не содержит данных");
        const blob = new Blob(chunks, { type: mimeType.split(";")[0] || "audio/webm" });
        if (blob.size === 0) throw new Error("Запись получилась пустой");

        const entry = await saveRecording({
          kind: "voice-sample",
          createdAt: startedAtRef.current || Date.now(),
          durationMs: Math.max(200, durationMs),
          mimeType,
          size: blob.size,
          blob,
          label: "Голосовой образец",
          transcript: codeCandidate || undefined,
        });

        if (!mountedRef.current || runId !== runIdRef.current) return;

        if (savedUrlRef.current) URL.revokeObjectURL(savedUrlRef.current);
        const url = URL.createObjectURL(blob);
        savedUrlRef.current = url;

        if (codeCandidate) {
          setRecognizedText(codeCandidate);
          if (!settingsRef.current.codeWord.trim()) {
            updateSettingsRef.current({ codeWord: codeCandidate });
          }
        } else {
          setRecognizedText("");
        }

        setSample({ url, durationMs: Math.max(200, durationMs), mimeType });
        setIsPlaying(false);
        onSampleSavedRef.current(entry);
        setError(null);
        finishingRef.current = false;
        setPhaseSafe("saved");
      } catch (err) {
        releaseStream();
        finishingRef.current = false;
        if (!mountedRef.current || runId !== runIdRef.current) return;
        setError(
          err instanceof Error ? err.message : "Не удалось сохранить голосовой образец.",
        );
        setPhaseSafe("error");
      }
    },
    [releaseStream, setPhaseSafe],
  );

  const finishRecording = useCallback(
    (runId: number) => {
      if (runId !== runIdRef.current) return;
      if (phaseRef.current !== "recording" || finishingRef.current) return;
      finishingRef.current = true;
      clearTimers();
      stopSpeech();
      const durationMs = Date.now() - startedAtRef.current;
      setPhaseSafe("saving");
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          void finalizeSample(runId, durationMs);
        }
      } else {
        void finalizeSample(runId, durationMs);
      }
    },
    [clearTimers, finalizeSample, setPhaseSafe, stopSpeech],
  );

  const startRecording = useCallback(async () => {
    if (
      phaseRef.current === "requesting" ||
      phaseRef.current === "recording" ||
      phaseRef.current === "saving"
    ) {
      return;
    }
    if (!isMediaSupported()) {
      setError("Браузер не поддерживает запись с микрофона.");
      setPhaseSafe("error");
      return;
    }

    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    finishingRef.current = false;
    clearTimers();
    stopSpeech();
    releaseStream();
    chunksRef.current = [];
    liveTranscriptRef.current = "";
    finalTranscriptRef.current = "";
    setLiveTranscript("");
    setRecognizedText("");
    setError(null);
    setElapsedMs(0);
    setSample((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      savedUrlRef.current = null;
      return null;
    });
    setIsPlaying(false);
    setPhaseSafe("requesting");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (err) {
      if (!mountedRef.current || runId !== runIdRef.current) return;
      setError(mediaErrorMessage(err));
      setPhaseSafe("error");
      return;
    }

    if (!mountedRef.current || runId !== runIdRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;

    let recorder: MediaRecorder;
    const mimeType = pickMimeType(false);
    try {
      recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType, audioBitsPerSecond: 128000 } : undefined,
      );
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        releaseStream();
        setError(mediaErrorMessage(err));
        setPhaseSafe("error");
        return;
      }
    }
    recorderRef.current = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const durationMs = Date.now() - startedAtRef.current;
      void finalizeSample(runId, durationMs);
    };

    try {
      recorder.start(200);
    } catch (err) {
      releaseStream();
      recorderRef.current = null;
      setError(mediaErrorMessage(err));
      setPhaseSafe("error");
      return;
    }

    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    finishingRef.current = false;
    setPhaseSafe("recording");

    // Live transcription alongside the audio recording (best effort).
    if (isSpeechRecognitionSupported()) {
      const Ctor = getSpeechRecognitionCtor();
      if (Ctor) {
        try {
          const recognition = new Ctor() as unknown as RecognitionInstance;
          recognition.lang = "ru-RU";
          recognition.continuous = false;
          recognition.interimResults = true;
          recognition.maxAlternatives = 3;
          recognition.onresult = (event) => {
            if (runId !== runIdRef.current || !mountedRef.current) return;
            let text = "";
            let hasFinal = false;
            for (let i = 0; i < event.results.length; i += 1) {
              const result = event.results[i];
              if (result?.[0]?.transcript) text += `${result[0].transcript} `;
              if (result?.isFinal) hasFinal = true;
            }
            const combined = text.replace(/\s+/g, " ").trim();
            if (!combined) return;
            liveTranscriptRef.current = combined;
            setLiveTranscript(combined);
            if (hasFinal) {
              finalTranscriptRef.current = combined;
              if (phaseRef.current === "recording") {
                if (softFinishRef.current !== null) {
                  window.clearTimeout(softFinishRef.current);
                }
                softFinishRef.current = window.setTimeout(() => {
                  softFinishRef.current = null;
                  finishRecording(runId);
                }, 750);
              }
            }
          };
          recognition.onerror = () => {
            // Speech recognition errors never interrupt the audio recording.
          };
          recognition.onend = () => {
            // no-op
          };
          recognitionRef.current = recognition;
          recognition.start();
        } catch {
          recognitionRef.current = null;
        }
      }
    }

    tickRef.current = window.setInterval(() => {
      if (!mountedRef.current) return;
      setElapsedMs(Math.min(MAX_SAMPLE_MS, Date.now() - startedAt));
    }, 100);

    maxTimerRef.current = window.setTimeout(() => {
      finishRecording(runId);
    }, MAX_SAMPLE_MS);
  }, [
    clearTimers,
    finalizeSample,
    finishRecording,
    releaseStream,
    setPhaseSafe,
    stopSpeech,
  ]);

  const handleRecordClick = () => {
    if (phase === "recording") {
      finishRecording(runIdRef.current);
    } else if (phase !== "requesting" && phase !== "saving") {
      void startRecording();
    }
  };

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.currentTime = 0;
      void audio.play().catch(() => setIsPlaying(false));
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      clearTimers();
      stopSpeech();
      releaseStream();
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder) {
        recorder.onstop = null;
        recorder.ondataavailable = null;
        try {
          if (recorder.state !== "inactive") recorder.stop();
        } catch {
          // ignore
        }
      }
      if (savedUrlRef.current) {
        URL.revokeObjectURL(savedUrlRef.current);
        savedUrlRef.current = null;
      }
    };
  }, [clearTimers, releaseStream, stopSpeech]);

  const busy = phase === "requesting" || phase === "saving";
  const isRecording = phase === "recording";
  const currentCodeWord = settings.codeWord.trim();
  const normalizedCurrent = normalizeSpeech(currentCodeWord);
  const autoFilled = Boolean(
    recognizedText && normalizedCurrent && normalizeSpeech(recognizedText) === normalizedCurrent,
  );

  return (
    <motion.div
      key="step1"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="screen-pad-top screen-pad-bottom flex h-full flex-col items-center overflow-y-auto px-7"
    >
      <h2 className="mb-5 mt-1 text-center text-[28px] font-black leading-tight">
        Голосовая активация
      </h2>

      <div className="relative mb-4 shrink-0">
        <div
          className={cn(
            "absolute inset-0 rounded-full bg-red-600/20 blur-3xl transition-opacity",
            isRecording ? "opacity-100" : "opacity-70",
          )}
        />
        <button
          type="button"
          onClick={handleRecordClick}
          disabled={busy}
          aria-label={isRecording ? "Остановить запись" : "Записать кодовое слово"}
          className={cn(
            "relative flex h-36 w-36 items-center justify-center rounded-full border-4 border-zinc-800 bg-zinc-900/80 transition-transform active:scale-95 disabled:cursor-wait",
            isRecording && "border-red-600/70",
            phase === "saved" && "border-green-600/40",
          )}
        >
          {phase === "requesting" || phase === "saving" ? (
            <Loader2 size={52} className="animate-spin text-red-500" />
          ) : isRecording ? (
            <Square size={46} className="fill-red-600 text-red-600" />
          ) : (
            <Mic
              size={58}
              className={cn(
                "text-red-600",
                (phase === "saved" || phase === "error") && "text-red-500",
              )}
            />
          )}
          {isRecording && (
            <>
              <motion.div
                initial={{ scale: 0.9, opacity: 0.8 }}
                animate={{ scale: 1.25, opacity: 0 }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 rounded-full border-4 border-red-600"
              />
              <motion.div
                initial={{ scale: 0.9, opacity: 0.5 }}
                animate={{ scale: 1.45, opacity: 0 }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut", delay: 0.45 }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-red-600"
              />
            </>
          )}
        </button>
      </div>

      <div className="mb-4 flex min-h-[54px] w-full flex-col items-center justify-center text-center">
        {phase === "idle" && (
          <p className="px-3 text-[12px] font-bold leading-relaxed text-zinc-500">
            Нажмите на микрофон и произнесите кодовое слово.
            <br />
            Запись остановится автоматически.
          </p>
        )}
        {phase === "requesting" && (
          <p className="text-[12px] font-bold text-zinc-400">
            Запрашиваем доступ к микрофону…
          </p>
        )}
        {isRecording && (
          <>
            <p className="flex items-center gap-2 text-[12px] font-black text-red-400">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-rec-blink" />
              Запись… {formatDuration(elapsedMs)} / {formatDuration(MAX_SAMPLE_MS)}
            </p>
            <p className="mt-1 max-w-[280px] truncate text-[12px] font-bold text-white">
              {liveTranscript
                ? `«${liveTranscript}»`
                : `Скажите: «${currentCodeWord || "ПОМОГИТЕ"}»`}
            </p>
          </>
        )}
        {phase === "saving" && (
          <p className="text-[12px] font-bold text-zinc-400">
            Сохраняем голосовой образец…
          </p>
        )}
        {phase === "saved" && sample && (
          <div className="flex w-full flex-col items-center gap-2">
            <div className="flex items-center gap-2.5 rounded-full border border-green-800/50 bg-green-950/30 py-1.5 pl-2 pr-4">
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={isPlaying ? "Пауза" : "Прослушать образец"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-black transition-transform active:scale-90"
              >
                {isPlaying ? (
                  <Pause size={15} className="fill-black" />
                ) : (
                  <Play size={15} className="ml-0.5 fill-black" />
                )}
              </button>
              <div className="text-left">
                <p className="text-[11px] font-black text-green-400">
                  Образец сохранён · {formatDuration(sample.durationMs)}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Нажмите, чтобы прослушать
                </p>
              </div>
            </div>
            <audio
              ref={audioRef}
              src={sample.url}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
          </div>
        )}
        {phase === "error" && error && (
          <p className="rounded-xl border border-red-900/50 bg-red-950/30 px-3 py-2 text-[11px] font-bold leading-relaxed text-red-400">
            {error}
          </p>
        )}
      </div>

      <div className="mb-auto w-full space-y-4">
        {recognizedText && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">
                Распознано из записи
              </p>
              <p className="mt-0.5 truncate text-sm font-black text-white">
                «{recognizedText}»
              </p>
            </div>
            {autoFilled ? (
              <span className="flex shrink-0 items-center gap-1 text-[10px] font-black text-green-400">
                <CheckCircle2 size={14} /> Подставлено
              </span>
            ) : (
              <button
                type="button"
                onClick={() => updateSettings({ codeWord: recognizedText })}
                className="shrink-0 rounded-xl bg-zinc-800 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white transition-colors hover:bg-zinc-700"
              >
                Подставить
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          <p className="px-2 text-center text-[12px] font-bold leading-relaxed text-zinc-500">
            Введите или запишите кодовое слово для активации SOS
          </p>
          <Input
            placeholder="Напр. ПОМОГИТЕ"
            value={settings.codeWord}
            onChange={(value) => updateSettings({ codeWord: value })}
            className="[&_input]:text-center [&_input]:font-black [&_input]:uppercase [&_input]:tracking-wider"
            maxLength={40}
          />
        </div>

        <div className="space-y-2">
          <p className="px-2 text-center text-[12px] font-bold leading-relaxed text-zinc-500">
            Слово для отмены (по умолчанию «Отмена»)
          </p>
          <Input
            placeholder="Напр. ОТМЕНА"
            value={settings.cancelWord}
            onChange={(value) => updateSettings({ cancelWord: value })}
            className="[&_input]:text-center [&_input]:font-black [&_input]:uppercase [&_input]:tracking-wider"
            maxLength={40}
          />
        </div>

        {isRecording && (
          <p className="flex items-center justify-center gap-1.5 text-center text-[10px] font-bold text-zinc-500">
            <AudioLines size={13} className="text-red-500" />
            Идёт запись голоса · нажмите квадрат, чтобы остановить
          </p>
        )}
      </div>

      <div className="screen-pad-bottom mt-4 flex w-full shrink-0 gap-3">
        <Button variant="secondary" onClick={onBack} className="flex-1">
          Назад
        </Button>
        <Button
          onClick={onNext}
          disabled={!settings.codeWord.trim() || isRecording || busy}
          className="flex-[2]"
        >
          {settings.onboardingComplete ? "Сохранить" : "Продолжить"}
        </Button>
      </div>
    </motion.div>
  );
}
