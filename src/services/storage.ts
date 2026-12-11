/**
 * @fileoverview Persistence: one JSON blob for the app data and one for a ringing session,
 * in AsyncStorage (localStorage on web). Everything read back goes through the sanitisers,
 * so a corrupt or old blob can never crash the app (sanitizeAppData, sanitizeSession).
 * Data saved by earlier builds under other keys is moved to the current keys the first time it is
 * read (src/core/storage-keys.ts).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_NAME } from '@/constants/brand';
import { sanitizeAppData } from '@/core/alarm/settings';
import { findStored, legacyStorageKeys, storageKey } from '@/core/storage-keys';
import type {
  AlarmModuleId,
  DismissReason,
  GameId,
  GameOverInfo,
  SessionPhase,
  SessionState,
} from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';

/** The names of the two blobs, without the prefix. */
export const DATA_NAME = 'data:v1';
export const SESSION_NAME = 'session:v1';

export const DATA_KEY = storageKey(DATA_NAME);
export const SESSION_KEY = storageKey(SESSION_NAME);

/**
 * The blob called name. When the current key has none, the newest one under a key of an earlier
 * build is moved over (saved under the current key and removed from the old one). A failed move
 * still returns the old blob, and the move is tried again on the next read.
 */
export async function readMigrated(name: string): Promise<string | null> {
  const key = storageKey(name);
  const found = findStored(await AsyncStorage.multiGet([key, ...legacyStorageKeys(name)]));
  if (found?.legacyKey) {
    try {
      await AsyncStorage.setItem(key, found.value);
      await AsyncStorage.removeItem(found.legacyKey);
    } catch (error) {
      console.warn(`${APP_NAME}: could not move saved data to the new key`, error);
    }
  }
  return found?.value ?? null;
}

/** The app data as loaded, and whether storage could not be read at all. */
export interface LoadedAppData {
  data: AppData;
  /**
   * Storage failed (not a missing or damaged blob): `data` is the defaults, while the saved data
   * may still be there. The platform's schedule should then be left as it is.
   */
  readFailed: boolean;
}

function parseAppData(raw: string | null): AppData {
  try {
    return sanitizeAppData(raw ? JSON.parse(raw) : null);
  } catch (error) {
    console.warn(`${APP_NAME}: saved data is damaged, using defaults`, error);
    return sanitizeAppData(null);
  }
}

/** Load the app data, falling back to defaults when nothing (or garbage) is stored. */
export async function readAppData(): Promise<LoadedAppData> {
  let raw: string | null;
  try {
    raw = await readMigrated(DATA_NAME);
  } catch (error) {
    console.warn(`${APP_NAME}: could not read saved data, using defaults`, error);
    return { data: sanitizeAppData(null), readFailed: true };
  }
  return { data: parseAppData(raw), readFailed: false };
}

/** The app data alone (see readAppData). */
export async function loadAppData(): Promise<AppData> {
  return (await readAppData()).data;
}

export async function saveAppData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn(`${APP_NAME}: could not save data`, error);
  }
}

/** The ringing session survives the app being killed, so snoozes and give-ups are not reset. */
export async function loadSession(): Promise<SessionState | null> {
  try {
    const raw = await readMigrated(SESSION_NAME);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSession(parsed);
  } catch {
    return null;
  }
}

export async function saveSession(session: SessionState): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    console.warn(`${APP_NAME}: could not save the alarm session`, error);
  }
}

export async function clearSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing useful to do: a stale session is ignored on the next ring anyway.
  }
}

const PHASES: readonly SessionPhase[] = ['ringing', 'snoozing', 'gaveUp', 'dismissed'];
const MODULES: readonly AlarmModuleId[] = ['normal', 'blubbels', 'movement'];
const GAME_IDS: readonly GameId[] = ['blubbels', 'plop'];
const DISMISS_REASONS: readonly DismissReason[] = [
  'stopped',
  'score',
  'timeout',
  'charger',
  'test',
];

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function choice<T extends string>(value: unknown, choices: readonly T[]): T | null {
  return choices.find((c) => c === value) ?? null;
}

function numberOrNull(value: unknown): number | null {
  return isFiniteNumber(value) ? value : null;
}

function readMotion(value: unknown): SessionState['lastMotion'] {
  if (!isFields(value)) {
    return null;
  }
  const { x, y, z } = value;
  return isFiniteNumber(x) && isFiniteNumber(y) && isFiniteNumber(z) ? { x, y, z } : null;
}

function readGameOver(value: unknown): GameOverInfo | null {
  if (!isFields(value)) {
    return null;
  }
  const { score, needed, passed } = value;
  return isFiniteNumber(score) && isFiniteNumber(needed) && typeof passed === 'boolean'
    ? { score, needed, passed }
    : null;
}

interface SessionCore {
  startedAt: number;
  numSnooze: number;
  volume: number;
  playing: boolean;
  lastActiveAt: number;
  test: boolean;
}

/** The fields a session cannot do without, or null when one is missing or wrong. */
function readCore(v: Fields): SessionCore | null {
  const { startedAt, numSnooze, volume, playing, lastActiveAt, test } = v;
  const numbersOk =
    isFiniteNumber(startedAt) &&
    isFiniteNumber(numSnooze) &&
    isFiniteNumber(volume) &&
    isFiniteNumber(lastActiveAt);
  if (!numbersOk || typeof playing !== 'boolean' || typeof test !== 'boolean') {
    return null;
  }
  return { startedAt, numSnooze, volume, playing, lastActiveAt, test };
}

/**
 * A stored session, checked field by field: null when a field the session cannot do without is
 * missing or wrong (a snooze needs its end time); the optional fields fall back to null and the
 * volume is clamped to 0..1.
 */
export function sanitizeSession(value: unknown): SessionState | null {
  const core = isFields(value) ? readCore(value) : null;
  if (!isFields(value) || core === null) {
    return null;
  }
  const phase = choice(value.phase, PHASES);
  const module = choice(value.module, MODULES);
  const snoozeUntil = numberOrNull(value.snoozeUntil);
  if (phase === null || module === null || (phase === 'snoozing' && snoozeUntil === null)) {
    return null;
  }
  return {
    module,
    // Sessions saved before there were several alarms do not say which one rang.
    alarmId: typeof value.alarmId === 'string' && value.alarmId !== '' ? value.alarmId : null,
    // Sessions saved before Plop existed have no game: they were Blubbels.
    game: choice(value.game, GAME_IDS) ?? 'blubbels',
    test: core.test,
    phase,
    startedAt: core.startedAt,
    snoozeUntil,
    numSnooze: Math.max(0, Math.round(core.numSnooze)),
    volume: Math.min(1, Math.max(0, core.volume)),
    playing: core.playing,
    playingSince: core.playing ? (numberOrNull(value.playingSince) ?? core.startedAt) : null,
    lastActiveAt: core.lastActiveAt,
    lastMotion: readMotion(value.lastMotion),
    gameOver: readGameOver(value.gameOver),
    dismissReason: choice(value.dismissReason, DISMISS_REASONS),
  };
}
