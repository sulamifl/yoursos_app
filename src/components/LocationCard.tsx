import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
} from "lucide-react";
import type { GeolocationState } from "../hooks/useGeolocation";
import {
  copyToClipboard,
  formatClock,
  formatCoords,
  mapsUrl,
} from "../lib/format";
import { cn } from "../lib/utils";

interface Props {
  geo: GeolocationState;
  onToast?: (message: string) => void;
}

export function LocationCard({ geo, onToast }: Props) {
  const { coords, status, accuracy, updatedAt, error, refreshing, refresh } = geo;
  const hasFix = coords !== null;

  const handleCopy = async () => {
    if (!coords) return;
    const withMeta = `${formatCoords(coords)}${
      accuracy ? ` (±${accuracy} м)` : ""
    }`;
    const ok = await copyToClipboard(withMeta);
    onToast?.(ok ? "Координаты скопированы" : "Не удалось скопировать координаты");
  };

  let icon = <MapPin size={18} />;
  let iconClass = "bg-white/10 text-white";
  let title = "Определяем геопозицию…";
  let subtitle = "Разрешите доступ к местоположению в браузере";
  let dotClass = "bg-amber-400 animate-pulse";
  let action: React.ReactNode = null;

  if (status === "unsupported") {
    icon = <AlertTriangle size={18} />;
    iconClass = "bg-red-600/20 text-red-400";
    title = "Геолокация не поддерживается";
    subtitle = "Браузер не умеет определять местоположение";
    dotClass = "bg-red-500";
  } else if (hasFix) {
    icon = <MapPin size={18} />;
    iconClass = "bg-green-500/15 text-green-400";
    title = "Геопозиция определена";
    subtitle = `${formatCoords(coords)}${
      accuracy ? ` · ±${accuracy} м` : ""
    }`;
    dotClass = "bg-green-500";
    action = (
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={refresh}
          aria-label="Обновить геопозицию"
          title="Обновить геопозицию"
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
        >
          <RefreshCw size={14} className={cn(refreshing && "animate-spin")} />
        </button>
        <a
          href={mapsUrl(coords)}
          target="_blank"
          rel="noreferrer"
          aria-label="Открыть геопозицию на карте"
          title="Открыть на карте"
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
        >
          <ExternalLink size={14} />
        </a>
      </div>
    );
  } else if (status === "denied") {
    icon = <AlertTriangle size={18} />;
    iconClass = "bg-red-600/20 text-red-400";
    title = "Нет доступа к геолокации";
    subtitle = "Разрешите геоданные в настройках браузера и повторите";
    dotClass = "bg-red-500";
    action = (
      <button
        type="button"
        onClick={refresh}
        className="shrink-0 rounded-xl bg-zinc-800 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white transition-colors hover:bg-zinc-700"
      >
        Повторить
      </button>
    );
  } else if (status === "requesting") {
    icon = <Loader2 size={18} className="animate-spin" />;
    iconClass = "bg-white/10 text-white";
    title = "Определяем геопозицию…";
    subtitle = "Разрешите доступ к местоположению в браузере";
    dotClass = "bg-amber-400 animate-pulse";
  } else {
    icon = <AlertTriangle size={18} />;
    iconClass = "bg-amber-500/15 text-amber-400";
    title = "Геопозиция не определена";
    subtitle = error ?? "Проверьте GPS и повторите попытку";
    dotClass = "bg-amber-400";
    action = (
      <button
        type="button"
        onClick={refresh}
        className="shrink-0 rounded-xl bg-zinc-800 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white transition-colors hover:bg-zinc-700"
      >
        {refreshing ? "Поиск…" : "Повторить"}
      </button>
    );
  }

  const info = (
    <>
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
          iconClass,
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClass)} />
          <p className="truncate text-[11px] font-black uppercase tracking-wide text-white">
            {title}
          </p>
        </div>
        <p
          className={cn(
            "mt-0.5 truncate text-[10px] font-bold text-zinc-500",
            hasFix && "font-mono tabular-nums tracking-tight",
          )}
          title={
            hasFix && updatedAt
              ? `${subtitle} · обновлено ${formatClock(updatedAt)}`
              : subtitle
          }
        >
          {subtitle}
        </p>
      </div>
    </>
  );

  return (
    <div className="mx-7 mb-3 flex items-center gap-3 rounded-[22px] border border-zinc-800 bg-zinc-900/50 p-3">
      {hasFix ? (
        <button
          type="button"
          onClick={handleCopy}
          title="Скопировать координаты"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
        >
          {info}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{info}</div>
      )}
      {action}
    </div>
  );
}
