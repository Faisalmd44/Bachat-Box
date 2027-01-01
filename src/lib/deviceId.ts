import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';

const STORAGE_KEY = 'bachatbox_device_id';

let cached: Promise<string> | null = null;

function fallbackId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // Storage blocked (private mode): a per-session ID still works for this sign-up.
    return crypto.randomUUID();
  }
}

/**
 * Stable identifier for this device, prefixed with the platform ("android:…", "web:…").
 * Android: Device.getId() (ANDROID_ID, survives reinstalls, resets on factory reset).
 * Web / errors: a random ID persisted in localStorage.
 * Used to limit the welcome bonus; the server treats it as a hint, not proof.
 */
export function getDeviceId(): Promise<string> {
  cached ??= (async () => {
    const platform = Capacitor.getPlatform();
    try {
      const { identifier } = await Device.getId();
      if (identifier) return `${platform}:${identifier}`;
    } catch {
      // Plugin unavailable: fall through.
    }
    return `${platform}:${fallbackId()}`;
  })();
  return cached;
}
