/**
 * @fileoverview What the web alarm keeps in localStorage so a reload does not lose it: the alarm
 * schedule and the snooze, the ring defaults from configure(), and a real ring in progress
 * (reloading the page does not silence the alarm). Everything read back is checked, so a corrupt
 * blob cannot crash the app. A blob from before there were several alarms held one pending ring
 * (`pending`): it is read as the snooze or as a schedule of one.
 * A blob saved by an earlier build under another key is moved to the current key the first time
 * it is read (src/core/storage-keys.ts).
 */
import { sanitizeSound } from '@/core/alarm/settings';
import { findStored, legacyStorageKeys, storageKey } from '@/core/storage-keys';
import type { AlarmKind, RingOptions, RingSource } from '@/types/platform.types';

import type { PendingAlarm } from './alarm-platform-scheduler';
import { DEFAULT_RING_OPTIONS, isAlarmKind, readRingSource } from './alarm-platform-shared';

/** The part of the Web Storage API we use (localStorage, or a fake in tests). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StoredRing extends RingSource {
  startedAt: number;
  kind: AlarmKind;
}

export interface WebPlatformData {
  /** The alarm schedule, sorted by time. */
  alarms: PendingAlarm[];
  snooze: PendingAlarm | null;
  defaults: Omit<RingOptions, 'test' | 'source'>;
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
  return {
    triggerAt: value.triggerAt,
    kind: value.kind,
    ...readRingSource(value.alarmId, value.module),
  };
}

function isPending(value: PendingAlarm | null): value is PendingAlarm {
  return value !== null;
}

/** The schedule and the snooze, or the one pending ring of an older blob as either. */
function readSchedule(data: Loose): Pick<WebPlatformData, 'alarms' | 'snooze'> {
  if (Array.isArray(data.alarms)) {
    const alarms = data.alarms.map(readPending).filter(isPending);
    return {
      alarms: alarms
        .filter((alarm) => alarm.kind === 'alarm')
        .sort((a, b) => a.triggerAt - b.triggerAt),
      snooze: readPending(data.snooze),
    };
  }
  const old = readPending(data.pending);
  if (old?.kind === 'snooze') {
    return { alarms: [], snooze: old };
  }
  return { alarms: old === null ? [] : [old], snooze: null };
}

function readRing(value: unknown): StoredRing | null {
  if (!isRecord(value) || !isTime(value.startedAt) || !isAlarmKind(value.kind)) {
    return null;
  }
  return {
    startedAt: value.startedAt,
    kind: value.kind,
    ...readRingSource(value.alarmId, value.module),
  };
}

function readDefaults(value: unknown): Omit<RingOptions, 'test' | 'source'> {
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
    ...readSchedule(data),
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
