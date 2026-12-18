import { useCallback, useEffect, useRef, useState } from "react";
import type { Coords } from "../lib/format";

export type GeoStatus =
  | "unsupported"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable"
  | "timeout";

export interface GeolocationState {
  supported: boolean;
  status: GeoStatus;
  coords: Coords | null;
  accuracy: number | null;
  updatedAt: number | null;
  error: string | null;
  refreshing: boolean;
  refresh: () => void;
}

const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20000,
  maximumAge: 5000,
};

export function useGeolocation(): GeolocationState {
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  const [status, setStatus] = useState<GeoStatus>(supported ? "requesting" : "unsupported");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const coordsRef = useRef<Coords | null>(null);
  const mountedRef = useRef(true);

  const handleSuccess = useCallback((position: GeolocationPosition) => {
    if (!mountedRef.current) return;
    const next: Coords = {
      lat: Number(position.coords.latitude.toFixed(6)),
      lng: Number(position.coords.longitude.toFixed(6)),
    };
    coordsRef.current = next;
    setCoords(next);
    setAccuracy(
      Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null,
    );
    setUpdatedAt(position.timestamp || Date.now());
    setStatus("granted");
    setError(null);
    setRefreshing(false);
  }, []);

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (!mountedRef.current) return;
    setRefreshing(false);
    const hasFix = coordsRef.current !== null;
    if (err.code === err.PERMISSION_DENIED) {
      setStatus("denied");
      setError("Доступ к геолокации запрещён. Разрешите его в настройках браузера.");
      return;
    }
    if (err.code === err.POSITION_UNAVAILABLE) {
      setError("Местоположение недоступно: нет сигнала GPS или сети.");
      if (!hasFix) setStatus("unavailable");
      return;
    }
    if (err.code === err.TIMEOUT) {
      setError("Не удалось определить местоположение за отведённое время.");
      if (!hasFix) setStatus("timeout");
      return;
    }
    setError("Ошибка определения местоположения.");
    if (!hasFix) setStatus("unavailable");
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      setError("Браузер не поддерживает геолокацию.");
      return;
    }

    let watchId: number | null = null;
    try {
      watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, GEO_OPTIONS);
    } catch {
      setStatus("unavailable");
      setError("Не удалось запустить отслеживание геолокации.");
    }

    return () => {
      mountedRef.current = false;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [handleSuccess, handleError]);

  const refresh = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setRefreshing(true);
    setError(null);
    if (!coordsRef.current) setStatus("requesting");
    try {
      navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
        ...GEO_OPTIONS,
        maximumAge: 0,
      });
    } catch {
      setRefreshing(false);
      setStatus("unavailable");
      setError("Не удалось запросить геолокацию.");
    }
  }, [handleSuccess, handleError]);

  return { supported, status, coords, accuracy, updatedAt, error, refreshing, refresh };
}
