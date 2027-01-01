import { useCallback, useEffect, useState } from 'react';
import type { LatLng } from './geo';

export type PositionState =
  | { status: 'locating' }
  | { status: 'ready'; position: LatLng }
  | { status: 'unavailable'; reason: string };

// Remembered for the session so switching tabs does not re-run geolocation.
let cachedPosition: LatLng | null = null;

function requestPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Location is not available on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (result) => resolve({ lat: result.coords.latitude, lng: result.coords.longitude }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? 'Location permission denied. Allow it to see distances.'
              : 'Could not get your location.',
          ),
        ),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  });
}

/** Asks for the device location once per session. `retry` asks again. */
export function useCurrentPosition(): PositionState & { retry: () => void } {
  const [state, setState] = useState<PositionState>(() =>
    cachedPosition ? { status: 'ready', position: cachedPosition } : { status: 'locating' },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cachedPosition && attempt === 0) return;
    let cancelled = false;
    setState({ status: 'locating' });
    requestPosition()
      .then((position) => {
        cachedPosition = position;
        if (!cancelled) setState({ status: 'ready', position });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ status: 'unavailable', reason: error instanceof Error ? error.message : 'Location unavailable.' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
