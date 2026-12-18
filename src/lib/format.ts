import type { UserSettings } from "../types";

export interface Coords {
  lat: number;
  lng: number;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Б";
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function formatClock(date: Date | number): string {
  const d = typeof date === "number" ? new Date(date) : date;
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Normalizes recognized speech / code words for reliable comparison. */
export function normalizeSpeech(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactPhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

export function isAppleMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function mapsUrl(coords: Coords): string {
  return `https://www.openstreetmap.org/?mlat=${coords.lat}&mlon=${coords.lng}#map=16/${coords.lat}/${coords.lng}`;
}

export function formatCoords(coords: Coords): string {
  return `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`;
}

export function buildSosMessage(
  settings: UserSettings,
  coords: Coords | null,
  accuracy: number | null,
): string {
  const intro = settings.isKidMode
    ? "ВНИМАНИЕ: Опасность угрожает!"
    : "SOS! Мне нужна помощь.";
  const location = coords
    ? `Мои координаты: ${formatCoords(coords)}${
        accuracy ? ` (точность ±${Math.round(accuracy)} м)` : ""
      }. Карта: ${mapsUrl(coords)}`
    : "Мои координаты: определяются...";

  const med = settings.medicalCard;
  const medParts: string[] = [];
  if (med.bloodType.trim()) medParts.push(`группа крови ${med.bloodType.trim()}`);
  if (med.allergies.trim()) medParts.push(`аллергии: ${med.allergies.trim()}`);
  if (med.conditions.trim()) medParts.push(`заболевания: ${med.conditions.trim()}`);
  if (med.medications.trim()) medParts.push(`лекарства: ${med.medications.trim()}`);
  const medLine = medParts.length ? ` Мед. карта: ${medParts.join("; ")}.` : "";

  return `${intro} ${location}.${medLine} Требуется помощь!`;
}

export function buildAutoVoiceMessage(
  coords: Coords | null,
  accuracy: number | null,
): string {
  const location = coords
    ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}${
        accuracy ? `. Точность плюс-минус ${Math.round(accuracy)} метров` : ""
      }`
    : "определяется";
  return `Внимание! Это автоматическое сообщение YourSOS. Пользователь не может говорить. Местоположение: ${location}. Требуется помощь!`;
}

export function buildSmsHref(phone: string, body: string): string {
  const to = compactPhone(phone);
  const sep = isAppleMobile() ? "&" : "?";
  return `sms:${to}${sep}body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppHref(phone: string, body: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
}

export function mediaErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name ?? "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Доступ запрещён. Разрешите использование камеры и микрофона в настройках браузера.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "Камера или микрофон не найдены на этом устройстве.";
    case "NotReadableError":
    case "TrackStartError":
      return "Устройство занято другим приложением.";
    case "OverconstrainedError":
      return "Устройство не поддерживает запрошенные параметры.";
    case "SecurityError":
      return "Для доступа к камере и микрофону нужен HTTPS или localhost.";
    default:
      return "Не удалось получить доступ к камере или микрофону.";
  }
}

export function isMediaSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined"
  );
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
  );
}

export type SpeechRecognitionCtor = new () => {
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
  onresult: ((event: unknown) => void) | null;
};

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy method
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
