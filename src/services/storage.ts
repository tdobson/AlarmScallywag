/**
 * @fileoverview Persistence: one JSON blob for the app data and one for a ringing session,
 * in AsyncStorage (localStorage on web). Everything read back goes through the sanitisers,
 * so a corrupt or old blob can never crash the app (sanitizeAppData, sanitizeSession).
 * Data saved under the old EvilAlarm keys is moved to the new keys the first time it is read.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sanitizeAppData } from '@/core/alarm/settings';
import type {
  AlarmModuleId,
  DismissReason,
  GameId,
  GameOverInfo,
  SessionPhase,
  SessionState,
} from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';

export const DATA_KEY = 'alarmscallywag:data:v1';
export const SESSION_KEY = 'alarmscallywag:session:v1';

/** Where earlier versions, still called EvilAlarm, kept the same blobs. */
export const LEGACY_DATA_KEY = 'evilalarm:data:v1';
export const LEGACY_SESSION_KEY = 'evilalarm:session:v1';

/**
 * The blob under key; when there is none, the one under oldKey, moved over to key (saved there and
 * removed from oldKey). A failed move still returns the old blob, and the move is tried again on
 * the next read.
 */
export async function readMigrated(key: string, oldKey: string): Promise<string | null> {
  const current = await AsyncStorage.getItem(key);
  if (current !== null) {
    return current;
  }
  const old = await AsyncStorage.getItem(oldKey);
  if (old === null) {
    return null;
  }
  try {
    await AsyncStorage.setItem(key, old);
    await AsyncStorage.removeItem(oldKey);
  } catch (error) {
    console.warn('AlarmScallywag: could not move saved data to the new name', error);
  }
  return old;
}

/** Load the app data, falling back to defaults when nothing (or garbage) is stored. */
export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await readMigrated(DATA_KEY, LEGACY_DATA_KEY);
    return sanitizeAppData(raw ? JSON.parse(raw) : null);
  } catch (error) {
    console.warn('AlarmScallywag: could not read saved data, using defaults', error);
    return sanitizeAppData(null);
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('AlarmScallywag: could not save data', error);
  }
}

/** The ringing session survives the app being killed, so snoozes and give-ups are not reset. */
export async function loadSession(): Promise<SessionState | null> {
  try {
    const raw = await readMigrated(SESSION_KEY, LEGACY_SESSION_KEY);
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
    console.warn('AlarmScallywag: could not save the alarm session', error);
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
