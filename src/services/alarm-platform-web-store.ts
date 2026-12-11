/**
 * @fileoverview What the web alarm keeps in localStorage so a reload does not lose it: the pending
 * alarm, the ring defaults from configure(), and a real ring in progress (reloading the page does
 * not silence the alarm). Everything read back is checked, so a corrupt blob cannot crash the app.
 * A blob saved by an earlier build under another key is moved to the current key the first time
 * it is read (src/core/storage-keys.ts).
 */
import { sanitizeSound } from '@/core/alarm/settings';
import { findStored, legacyStorageKeys, storageKey } from '@/core/storage-keys';
import type { AlarmKind, RingOptions } from '@/types/platform.types';

import type { PendingAlarm } from './alarm-platform-scheduler';
import { DEFAULT_RING_OPTIONS, isAlarmKind } from './alarm-platform-shared';

/** The part of the Web Storage API we use (localStorage, or a fake in tests). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StoredRing {
  startedAt: number;
  kind: AlarmKind;
}

export interface WebPlatformData {
  pending: PendingAlarm | null;
  defaults: Omit<RingOptions, 'test'>;
  ring: StoredRing | null;
}

export interface WebPlatformStore {
  load(): WebPlatformData;
  update(patch: Partial<WebPlatformData>): void;
}

/** The blob's name, without the prefix. */
export const WEB_PLATFORM_NAME = 'web-platform:v1';
export const WEB_PLATFORM_KEY = storageKey(WEB_PLATFORM_NAME);

type Loose = Record<string, unknown>;

const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null;
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function readPending(value: unknown): PendingAlarm | null {
  if (!isRecord(value) || !isTime(value.triggerAt) || !isAlarmKind(value.kind)) {
    return null;
  }
  return { triggerAt: value.triggerAt, kind: value.kind };
}

function readRing(value: unknown): StoredRing | null {
  if (!isRecord(value) || !isTime(value.startedAt) || !isAlarmKind(value.kind)) {
    return null;
  }
  return { startedAt: value.startedAt, kind: value.kind };
}

function readDefaults(value: unknown): Omit<RingOptions, 'test'> {
  if (!isRecord(value)) {
    return { ...DEFAULT_RING_OPTIONS };
  }
  const volume = isTime(value.volume) ? Math.min(1, Math.max(0, value.volume)) : undefined;
  return {
    volume: volume ?? DEFAULT_RING_OPTIONS.volume,
    vibrate: typeof value.vibrate === 'boolean' ? value.vibrate : DEFAULT_RING_OPTIONS.vibrate,
    sound: sanitizeSound(value.sound),
  };
}

export function parseWebPlatformData(raw: string | null): WebPlatformData {
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  const data: Loose = isRecord(parsed) ? parsed : {};
  return {
    pending: readPending(data.pending),
    defaults: readDefaults(data.defaults),
    ring: readRing(data.ring),
  };
}

/** The stored blob, moved over first when an earlier build saved it under another key. */
function readMigrated(storage: KeyValueStore): string | null {
  const keys = [WEB_PLATFORM_KEY, ...legacyStorageKeys(WEB_PLATFORM_NAME)];
  const found = findStored(keys.map((key) => [key, storage.getItem(key)] as const));
  if (found?.legacyKey) {
    try {
      storage.setItem(WEB_PLATFORM_KEY, found.value);
      storage.removeItem(found.legacyKey);
    } catch {
      // A full quota: use the old blob for now, the move is tried again on the next load.
    }
  }
  return found?.value ?? null;
}

export function createWebPlatformStore(storage: KeyValueStore | null): WebPlatformStore {
  const read = (): string | null => {
    try {
      return storage ? readMigrated(storage) : null;
    } catch {
      return null;
    }
  };
  let data = parseWebPlatformData(read());
  return {
    load() {
      return { ...data };
    },
    update(patch) {
      data = { ...data, ...patch };
      try {
        storage?.setItem(WEB_PLATFORM_KEY, JSON.stringify(data));
      } catch {
        // Private mode or a full quota: the alarm still works until the tab is closed.
      }
    },
  };
}
