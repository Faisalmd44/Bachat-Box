import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { LatLng } from './geo';

export type PositionFix = {
  position: LatLng;
  /** Radius of uncertainty in metres. */
  accuracy: number;
  /** When the fix was taken (ms since epoch). */
  updatedAt: number;
};

export type PositionSnapshot = {
  status: 'idle' | 'locating' | 'ready' | 'unavailable';
  /** Last successful fix. Kept while re-locating and after a failed refresh. */
  fix: PositionFix | null;
  /** Why the last attempt failed (status 'unavailable'). */
  reason: string | null;
};

// One shared store for the whole app, so a refresh started from the header
// also updates distance sorting on Live Deals.
let snapshot: PositionSnapshot = { status: 'idle', fix: null, reason: null };
const listeners = new Set<() => void>();
let inFlight = false;

function setSnapshot(next: PositionSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): PositionSnapshot {
  return snapshot;
}

/**
 * Asks the device for its location. `fresh` skips cached positions and asks for
 * GPS accuracy (used by the "Refresh location" button).
 */
export function requestPosition(fresh: boolean): void {
  if (inFlight) return;
  if (!('geolocation' in navigator)) {
    setSnapshot({ ...snapshot, status: 'unavailable', reason: 'Location is not available on this device.' });
    return;
  }

  inFlight = true;
  setSnapshot({ ...snapshot, status: 'locating', reason: null });
  navigator.geolocation.getCurrentPosition(
    (result) => {
      inFlight = false;
      setSnapshot({
        status: 'ready',
        reason: null,
        fix: {
          position: { lat: result.coords.latitude, lng: result.coords.longitude },
          accuracy: result.coords.accuracy,
          updatedAt: Date.now(),
        },
      });
    },
    (error) => {
      inFlight = false;
      setSnapshot({
        ...snapshot,
        status: 'unavailable',
        reason:
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied. Allow it in your phone settings to see distances.'
            : 'Could not get your location. Turn on GPS and try again.',
      });
    },
    fresh
      ? { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      : { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
  );
}

/** Current location state. Asks for a position on first use in the session. */
export function useCurrentPosition(): PositionSnapshot & { refresh: () => void } {
  const state = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    if (snapshot.status === 'idle') requestPosition(false);
  }, []);

  const refresh = useCallback(() => requestPosition(true), []);
  return { ...state, refresh };
}
