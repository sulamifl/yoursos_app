import React, { useEffect, useMemo, useState } from "react";
import { BatteryFull, Signal, Wifi } from "lucide-react";
import { cn } from "../lib/utils";

export const DEVICE_WIDTH = 417;
export const DEVICE_HEIGHT = 876;

export type VolumeButton = "up" | "down";

interface PhoneFrameProps {
  children: React.ReactNode;
  recording?: boolean;
  recordingElapsedMs?: number;
  volumePressed?: VolumeButton | null;
  onVolumePress?: (button: VolumeButton) => void;
  onVolumeRelease?: (button: VolumeButton) => void;
}

function useFitScale(): number {
  const compute = () => {
    if (typeof window === "undefined") return 1;
    if (window.innerWidth <= 560) return 1;
    const byHeight = (window.innerHeight - 20) / DEVICE_HEIGHT;
    const byWidth = (window.innerWidth - 20) / DEVICE_WIDTH;
    return Math.min(1, Math.max(0.5, Math.min(byHeight, byWidth)));
  };
  const [scale, setScale] = useState(compute);

  useEffect(() => {
    const update = () => setScale(compute());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return scale;
}

function StatusBar({
  recording,
  recordingElapsedMs,
}: {
  recording: boolean;
  recordingElapsedMs: number;
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  const time = useMemo(
    () =>
      now.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    [now],
  );
  const seconds = Math.max(0, Math.floor(recordingElapsedMs / 1000));
  const recLabel = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="device-status relative z-20 flex h-[54px] shrink-0 items-center justify-between px-8 pt-2 text-white">
      <div className="flex min-w-[64px] items-center">
        {recording ? (
          <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-[12px] font-bold leading-none">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            {recLabel}
          </span>
        ) : (
          <span className="pl-1 text-[15px] font-semibold tracking-tight">{time}</span>
        )}
      </div>

      {/* Dynamic Island */}
      <div className="pointer-events-none absolute left-1/2 top-[10px] flex h-[35px] w-[122px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-3 shadow-[0_0_0_1px_rgba(255,255,255,0.04)]">
        <span className="relative h-[11px] w-[11px] rounded-full bg-[#0b1220] ring-1 ring-zinc-800">
          <span className="absolute left-[2.5px] top-[2.5px] h-[3px] w-[3px] rounded-full bg-blue-900/80" />
        </span>
      </div>

      <div className="flex min-w-[64px] items-center justify-end gap-1.5">
        <Signal size={15} strokeWidth={2.5} />
        <Wifi size={15} strokeWidth={2.5} />
        <BatteryFull size={22} strokeWidth={2} />
      </div>
    </div>
  );
}

function SideButton({
  side,
  className,
  label,
  onHoldStart,
  onHoldEnd,
  pressed,
  disabled,
}: {
  side: "left" | "right";
  className: string;
  label: string;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  if (!onHoldStart) {
    return (
      <span
        aria-hidden="true"
        className={cn("device-side pointer-events-none", side, className)}
      />
    );
  }

  const start = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    onHoldStart();
  };
  const end = () => onHoldEnd?.();

  return (
    <button
      type="button"
      aria-label={`${label} — удерживайте 3 секунды для SOS`}
      title={`${label}: удерживайте 3 секунды для вызова SOS`}
      aria-disabled={disabled}
      onPointerDown={start}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if ((event.key === " " || event.key === "Enter") && !event.repeat) {
          event.preventDefault();
          onHoldStart();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          onHoldEnd?.();
        }
      }}
      onBlur={end}
      className={cn(
        "device-side cursor-pointer touch-none select-none outline-none",
        side,
        className,
        pressed && "active",
        disabled && "opacity-70",
      )}
    />
  );
}

export function PhoneFrame({
  children,
  recording = false,
  recordingElapsedMs = 0,
  volumePressed = null,
  onVolumePress,
  onVolumeRelease,
}: PhoneFrameProps) {
  const scale = useFitScale();

  return (
    <div className="phone-stage">
      <div className="stage-glow" aria-hidden="true" />

      <div className="stage-brand" aria-hidden="true">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-red-600 text-[11px] font-black">
            S
          </span>
          <span className="text-sm font-black uppercase tracking-[0.22em] text-white">
            YourSOS
          </span>
        </div>
        <p className="mt-2 max-w-[220px] text-xs leading-relaxed text-zinc-500">
          Экстренная помощь в один голос — геолокация, видео и голосовые команды.
        </p>
      </div>

      <div className="stage-note" aria-hidden="true">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
          Интерактивная демонстрация
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
          Разрешите доступ к геолокации, камере и микрофону.
          <br />
          Кнопки громкости на рамке удерживайте 3 секунды.
        </p>
      </div>

      <div
        className="device-fit"
        style={{ width: DEVICE_WIDTH * scale, height: DEVICE_HEIGHT * scale }}
      >
        <div
          className="device-scale"
          style={{ transform: `scale(${scale})`, width: DEVICE_WIDTH, height: DEVICE_HEIGHT }}
        >
          <div className="device">
            <SideButton side="left" className="side-action" label="Действие" />
            <SideButton
              side="left"
              className="side-vol-up"
              label="Громкость +"
              onHoldStart={() => onVolumePress?.("up")}
              onHoldEnd={() => onVolumeRelease?.("up")}
              pressed={volumePressed === "up"}
            />
            <SideButton
              side="left"
              className="side-vol-down"
              label="Громкость −"
              onHoldStart={() => onVolumePress?.("down")}
              onHoldEnd={() => onVolumeRelease?.("down")}
              pressed={volumePressed === "down"}
            />
            <SideButton side="right" className="side-power" label="Боковая кнопка" />

            <div className="device-screen">
              <StatusBar recording={recording} recordingElapsedMs={recordingElapsedMs} />
              <div className="app-viewport">{children}</div>
              <div className="home-indicator" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
