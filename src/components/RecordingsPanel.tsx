import { useEffect, useState } from "react";
import {
  AudioLines,
  Download,
  Mic,
  Trash2,
  Video,
} from "lucide-react";
import type { RecordingEntry } from "../lib/recordingsDb";
import {
  formatBytes,
  formatDateTime,
  formatDuration,
} from "../lib/format";

function kindMeta(kind: RecordingEntry["kind"]) {
  if (kind === "video") {
    return { label: "Видео SOS", icon: Video, tone: "bg-red-600/15 text-red-400" };
  }
  if (kind === "audio") {
    return { label: "Аудио SOS", icon: AudioLines, tone: "bg-amber-500/15 text-amber-400" };
  }
  return { label: "Голосовой образец", icon: Mic, tone: "bg-blue-500/15 text-blue-400" };
}

function extensionFor(mimeType: string, kind: RecordingEntry["kind"]): string {
  const type = mimeType.toLowerCase();
  if (type.includes("mp4")) return "mp4";
  if (type.includes("webm")) return "webm";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("mpeg")) return "mp3";
  if (type.includes("wav")) return "wav";
  return kind === "voice-sample" ? "webm" : "bin";
}

function downloadName(entry: RecordingEntry): string {
  const date = new Date(entry.createdAt);
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(
    date.getDate(),
  ).padStart(2, "0")}-${String(date.getHours()).padStart(2, "0")}${String(
    date.getMinutes(),
  ).padStart(2, "0")}${String(date.getSeconds()).padStart(2, "0")}`;
  return `yoursos-${entry.kind}-${stamp}.${extensionFor(entry.mimeType, entry.kind)}`;
}

function RecordingItem({
  entry,
  onDelete,
}: {
  entry: RecordingEntry;
  onDelete: (id: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const meta = kindMeta(entry.kind);
  const Icon = meta.icon;

  useEffect(() => {
    const objectUrl = URL.createObjectURL(entry.blob);
    setUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [entry.blob]);

  return (
    <div className="rounded-[22px] border border-zinc-800 bg-zinc-950/70 p-3.5">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}
        >
          <Icon size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-black text-white">
            {entry.label || meta.label}
          </p>
          <p className="mt-0.5 truncate text-[10px] font-bold text-zinc-500">
            {formatDateTime(entry.createdAt)} · {formatDuration(entry.durationMs)} ·{" "}
            {formatBytes(entry.size)}
          </p>
        </div>
        {url && (
          <a
            href={url}
            download={downloadName(entry)}
            aria-label="Скачать запись"
            title="Скачать запись"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            <Download size={15} />
          </a>
        )}
        <button
          type="button"
          onClick={() => onDelete(entry.id)}
          aria-label="Удалить запись"
          title="Удалить запись"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-400 transition-colors hover:bg-red-950 hover:text-red-400"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {entry.transcript && (
        <p className="mt-2.5 rounded-xl bg-zinc-900/80 px-3 py-2 text-[10px] font-bold leading-relaxed text-zinc-400">
          Распознано: «{entry.transcript}»
        </p>
      )}

      {url && entry.kind === "video" && (
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="mt-3 max-h-52 w-full rounded-2xl border border-zinc-800 bg-black"
        />
      )}
      {url && entry.kind !== "video" && (
        <audio
          src={url}
          controls
          preload="metadata"
          className="mt-3 h-9 w-full"
        />
      )}
    </div>
  );
}

export function RecordingsPanel({
  entries,
  onDelete,
}: {
  entries: RecordingEntry[];
  onDelete: (id: string) => void;
}) {
  if (entries.length === 0) {
    return (
      <div className="rounded-[22px] border border-dashed border-zinc-800 px-4 py-5 text-center">
        <p className="text-[11px] font-bold leading-relaxed text-zinc-500">
          Записей пока нет. Видео и аудио, снятые во время SOS, автоматически
          сохраняются сюда.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <RecordingItem key={entry.id} entry={entry} onDelete={onDelete} />
      ))}
    </div>
  );
}
