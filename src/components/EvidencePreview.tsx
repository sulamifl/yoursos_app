import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react";
import type { EvidenceRecorderState } from "../hooks/useEvidenceRecorder";
import { formatDuration } from "../lib/format";
import { cn } from "../lib/utils";

interface Props {
  recorder: EvidenceRecorderState;
  audioMuted?: boolean;
  variant?: "full" | "pip";
}

function kindLabel(hasVideo: boolean, hasAudio: boolean): string {
  if (hasVideo && hasAudio) return "Видео + аудио";
  if (hasVideo) return "Видео";
  return "Аудио";
}

export function EvidencePreview({ recorder, audioMuted = false, variant = "full" }: Props) {
  const { status, stream, hasVideo, hasAudio, elapsedMs, error } = recorder;
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (stream && hasVideo) {
      video.srcObject = stream;
      const playing = video.play();
      if (playing) playing.catch(() => undefined);
    } else {
      video.srcObject = null;
    }
    return () => {
      video.srcObject = null;
    };
  }, [stream, hasVideo]);

  const isRecording = status === "recording";
  const isLive = Boolean(stream && hasVideo && (isRecording || status === "requesting"));

  if (variant === "pip") {
    return (
      <div className="relative h-[116px] w-[88px] shrink-0 overflow-hidden rounded-[20px] border border-zinc-700/80 bg-zinc-900 shadow-2xl">
        {isLive ? (
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-b from-zinc-800 to-zinc-950 px-1 text-center">
            {status === "requesting" ? (
              <Loader2 size={18} className="animate-spin text-zinc-400" />
            ) : status === "error" ? (
              <AlertTriangle size={18} className="text-red-500" />
            ) : status === "idle" ? (
              <CheckCircle2 size={18} className="text-green-500" />
            ) : hasAudio ? (
              <Mic size={18} className={cn("text-red-400", isRecording && "animate-pulse")} />
            ) : (
              <VideoOff size={18} className="text-zinc-500" />
            )}
            <span className="text-[8px] font-black uppercase leading-tight tracking-wider text-zinc-400">
              {status === "requesting"
                ? "Доступ…"
                : status === "error"
                  ? "Нет камеры"
                  : status === "idle"
                    ? "Сохранено"
                    : hasAudio
                      ? "Аудио"
                      : "Запись"}
            </span>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-1.5">
          <span
            className={cn(
              "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase backdrop-blur-sm",
              isRecording
                ? "bg-black/60 text-white"
                : "bg-black/50 text-zinc-400",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isRecording ? "animate-pulse bg-red-500" : "bg-zinc-500",
              )}
            />
            {isRecording ? "REC" : status === "saving" ? "..." : "SOS"}
          </span>
          {isRecording && hasAudio && (
            <span className="rounded-full bg-black/60 p-1 text-white backdrop-blur-sm">
              {audioMuted ? <MicOff size={9} /> : <Mic size={9} />}
            </span>
          )}
        </div>
        {isRecording && (
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[9px] font-bold tabular-nums text-white backdrop-blur-sm">
            {formatDuration(elapsedMs)}
          </span>
        )}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex items-start gap-3 rounded-[24px] border border-red-900/50 bg-red-950/25 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-600/20 text-red-400">
          <AlertTriangle size={20} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-black uppercase tracking-wider text-red-400">
            Запись недоступна
          </p>
          <p className="mt-1 text-[11px] font-medium leading-relaxed text-zinc-400">
            {error ?? "Не удалось получить доступ к камере и микрофону."}
          </p>
        </div>
      </div>
    );
  }

  if (status === "idle") {
    return (
      <div className="flex items-center gap-3 rounded-[24px] border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-green-500/15 text-green-400">
          <CheckCircle2 size={20} />
        </div>
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-white">
            Запись сохранена
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            Видео и аудио доступны в разделе «Настройки → Записи SOS».
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-44 w-full overflow-hidden rounded-[24px] border border-zinc-800 bg-black">
      {isLive ? (
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black px-6 text-center">
          {status === "requesting" ? (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-zinc-300">
                <Loader2 size={22} className="animate-spin" />
              </div>
              <p className="text-[11px] font-bold text-zinc-400">
                Запрашиваем доступ к камере и микрофону…
              </p>
            </>
          ) : status === "saving" ? (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-zinc-300">
                <Loader2 size={22} className="animate-spin" />
              </div>
              <p className="text-[11px] font-bold text-zinc-400">
                Сохраняем запись в архив…
              </p>
            </>
          ) : hasVideo ? (
            <Video size={26} className="text-zinc-600" />
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-red-900/60 bg-red-950/40 text-red-400">
                <Mic size={28} className="animate-soft-pulse" />
              </div>
              <p className="text-[11px] font-bold text-zinc-400">
                Камера недоступна — записываем аудио
              </p>
            </div>
          )}
        </div>
      )}

      {isRecording && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/75 to-transparent p-3">
            <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white backdrop-blur-sm">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
              REC · {kindLabel(hasVideo, hasAudio)}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[9px] font-bold text-white backdrop-blur-sm">
              {hasAudio ? (
                audioMuted ? (
                  <MicOff size={11} className="text-red-400" />
                ) : (
                  <Mic size={11} className="text-green-400" />
                )
              ) : (
                <MicOff size={11} className="text-zinc-500" />
              )}
              {hasAudio ? (audioMuted ? "Микрофон выкл." : "Микрофон вкл.") : "Без звука"}
            </span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
              Идёт запись окружения…
            </span>
            <span className="rounded-full bg-black/60 px-2.5 py-1 font-mono text-xs font-black tabular-nums text-white backdrop-blur-sm">
              {formatDuration(elapsedMs)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
