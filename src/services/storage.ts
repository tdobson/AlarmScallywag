/**
 * @fileoverview Persistence: one JSON blob for the app data and one for a ringing session,
 * in AsyncStorage (localStorage on web). Everything read back goes through the sanitisers,
 * so a corrupt or old blob can never crash the app.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sanitizeAppData } from '@/core/alarm/settings';
import type { SessionState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';

const DATA_KEY = 'evilalarm:data:v1';
const SESSION_KEY = 'evilalarm:session:v1';

/** Load the app data, falling back to defaults when nothing (or garbage) is stored. */
export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(DATA_KEY);
    return sanitizeAppData(raw ? JSON.parse(raw) : null);
  } catch (error) {
    console.warn('EvilAlarm: could not read saved data, using defaults', error);
    return sanitizeAppData(null);
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('EvilAlarm: could not save data', error);
  }
}

/** The ringing session survives the app being killed, so snoozes and give-ups are not reset. */
export async function loadSession(): Promise<SessionState | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isSessionState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: SessionState): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    console.warn('EvilAlarm: could not save the alarm session', error);
  }
}

export async function clearSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing useful to do: a stale session is ignored on the next ring anyway.
  }
}

const PHASES = new Set(['ringing', 'snoozing', 'gaveUp', 'dismissed']);
const MODULES = new Set(['normal', 'blubbels', 'movement']);

function isSessionState(value: unknown): value is SessionState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    typeof v.phase === 'string' &&
    PHASES.has(v.phase) &&
    typeof v.module === 'string' &&
    MODULES.has(v.module) &&
    typeof v.startedAt === 'number' &&
    typeof v.numSnooze === 'number' &&
    typeof v.volume === 'number' &&
    typeof v.playing === 'boolean' &&
    typeof v.lastActiveAt === 'number' &&
    typeof v.test === 'boolean'
  );
}
