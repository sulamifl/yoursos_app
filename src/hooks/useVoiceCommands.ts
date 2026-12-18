import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
} from "../lib/format";

export type VoiceStatus =
  | "inactive"
  | "starting"
  | "listening"
  | "denied"
  | "error"
  | "unsupported";

export interface VoiceCommandsState {
  supported: boolean;
  status: VoiceStatus;
  error: string | null;
  lastTranscript: string;
  retry: () => void;
}

interface Options {
  enabled: boolean;
  lang?: string;
  onPhrase: (text: string) => void;
}

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: SpeechResultEventLike) => void) | null;
}

interface SpeechResultEventLike {
  resultIndex?: number;
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

function buildRecognition(): RecognitionLike | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  return new Ctor() as unknown as RecognitionLike;
}

/**
 * Continuous speech recognition with automatic restarts.
 * Keyword matching is done by the consumer (onPhrase), so changing the code
 * word does not require restarting the recognition session.
 */
export function useVoiceCommands({
  enabled,
  lang = "ru-RU",
  onPhrase,
}: Options): VoiceCommandsState {
  const supported = isSpeechRecognitionSupported();
  const [status, setStatus] = useState<VoiceStatus>(
    supported ? "inactive" : "unsupported",
  );
  const [error, setError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const onPhraseRef = useRef(onPhrase);
  onPhraseRef.current = onPhrase;
  const clearTranscriptRef = useRef<number | null>(null);

  useEffect(() => {
    if (!supported) {
      setStatus("unsupported");
      return;
    }
    if (!enabled) {
      setStatus("inactive");
      setError(null);
      setLastTranscript("");
      return;
    }

    let disposed = false;
    let fatal = false;
    let restartDelay = 350;
    let recognition: RecognitionLike | null = null;
    let restartTimer: number | null = null;

    const clearRestart = () => {
      if (restartTimer !== null) {
        window.clearTimeout(restartTimer);
        restartTimer = null;
      }
    };

    const scheduleRestart = (delay: number) => {
      if (disposed || fatal) return;
      clearRestart();
      restartTimer = window.setTimeout(() => {
        restartTimer = null;
        start();
      }, delay);
    };

    const ensureRecognition = (): RecognitionLike | null => {
      if (recognition) return recognition;
      const instance = buildRecognition();
      if (!instance) return null;

      instance.lang = lang;
      instance.continuous = true;
      instance.interimResults = true;
      instance.maxAlternatives = 3;

      instance.onstart = () => {
        if (disposed) return;
        restartDelay = 350;
        setStatus("listening");
        setError(null);
      };

      instance.onresult = (event) => {
        if (disposed) return;
        let combined = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const alternative = event.results[i]?.[0];
          if (alternative?.transcript) combined += `${alternative.transcript} `;
        }
        const text = combined.replace(/\s+/g, " ").trim();
        if (!text) return;

        setLastTranscript(text.slice(0, 90));
        if (clearTranscriptRef.current !== null) {
          window.clearTimeout(clearTranscriptRef.current);
        }
        clearTranscriptRef.current = window.setTimeout(() => {
          setLastTranscript("");
          clearTranscriptRef.current = null;
        }, 6000);

        onPhraseRef.current(text);
      };

      instance.onerror = (event) => {
        if (disposed) return;
        const code = event?.error ?? "unknown";
        if (code === "no-speech" || code === "aborted") return;
        if (code === "not-allowed" || code === "service-not-allowed") {
          fatal = true;
          setStatus("denied");
          setError(
            "Микрофон для голосовых команд недоступен. Нажмите на индикатор голоса, чтобы запросить доступ.",
          );
          return;
        }
        if (code === "audio-capture") {
          setStatus("error");
          setError("Микрофон не найден или занят другим приложением.");
          return;
        }
        if (code === "network") {
          restartDelay = 2500;
          setStatus("error");
          setError("Сервис распознавания речи временно недоступен. Пробуем переподключиться…");
          return;
        }
        restartDelay = 1200;
        setStatus("error");
        setError("Сбой распознавания речи. Пробуем переподключиться…");
      };

      instance.onend = () => {
        if (disposed || fatal) return;
        scheduleRestart(restartDelay);
      };

      recognition = instance;
      return instance;
    };

    const start = () => {
      if (disposed || fatal || document.hidden) return;
      const instance = ensureRecognition();
      if (!instance) return;
      try {
        setStatus((prev) => (prev === "listening" ? prev : "starting"));
        instance.start();
      } catch (err) {
        const name = (err as { name?: string } | null)?.name;
        if (name === "InvalidStateError") return;
        recognition = null;
        scheduleRestart(700);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        clearRestart();
        try {
          recognition?.abort();
        } catch {
          // ignore
        }
        recognition = null;
      } else {
        clearRestart();
        scheduleRestart(250);
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      clearRestart();
      document.removeEventListener("visibilitychange", onVisibility);
      if (clearTranscriptRef.current !== null) {
        window.clearTimeout(clearTranscriptRef.current);
        clearTranscriptRef.current = null;
      }
      try {
        recognition?.stop();
      } catch {
        // ignore
      }
      recognition = null;
    };
  }, [enabled, lang, retryTick, supported]);

  const retry = useCallback(() => {
    setError(null);
    setRetryTick((tick) => tick + 1);
  }, []);

  return { supported, status, error, lastTranscript, retry };
}
