/**
 * @fileoverview The app data reducer: every change to the persisted data, and the platform calls
 * it needs. Pure: given the same data and action it returns the same result, and it never mutates
 * its input. An action that changes nothing returns the data it was given (same object).
 *
 * The alarm list actions are in alarm-reducer.ts; this file adds the settings, history and best
 * scores.
 */
import { addFavorite, clearHistory, removeHistoryItem } from '@/core/alarm/history';
import { sanitizeSettings } from '@/core/alarm/settings';
import type { AlarmSettings, AlarmTime } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import { type AlarmAction, reduceAlarms, validTime } from './alarm-reducer';
import { type PlatformEffect, ringOptionsFor, type Transition } from './alarm-schedule';

export { FINISH_SLACK_MS, validTime } from './alarm-reducer';
export type { Transition } from './alarm-schedule';

export type AppAction =
  | AlarmAction
  | { type: 'updateSettings'; patch: Partial<AlarmSettings> }
  | { type: 'addFavorite'; time: AlarmTime }
  | { type: 'removeHistoryItem'; list: 'used' | 'favorites'; key: string }
  | { type: 'clearHistory' }
  | { type: 'recordBlubbelsScore'; score: number }
  | { type: 'recordPlopScore'; score: number }
  /** Launch only: tell the platform how to ring, whatever the alarms. */
  | { type: 'syncRingOptions' };

const NO_EFFECTS: PlatformEffect[] = [];

function unchanged(data: AppData): Transition {
  return { data, effects: NO_EFFECTS };
}

/** Same value: plain values by identity, lists (the games) item by item. */
function sameSetting(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => item === b[i]);
  }
  return a === b;
}

function settingsEqual(a: AlarmSettings, b: AlarmSettings): boolean {
  const keys = Object.keys(a) as (keyof AlarmSettings)[];
  return keys.every((key) => sameSetting(a[key], b[key]));
}

function updateSettings(data: AppData, patch: Partial<AlarmSettings>): Transition {
  const settings = sanitizeSettings({ ...data.settings, ...patch });
  if (settingsEqual(settings, data.settings)) {
    return unchanged(data);
  }
  return {
    data: { ...data, settings },
    effects: [{ type: 'configure', options: ringOptionsFor(settings) }],
  };
}

/** A whole, non-negative score; anything else counts as 0. */
export function normalizeScore(score: number): number {
  return Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
}

export function isNewBestScore(highScore: number, score: number): boolean {
  return normalizeScore(score) > highScore;
}

function recordBlubbelsScore(data: AppData, score: number): Transition {
  if (!isNewBestScore(data.blubbelsHighScore, score)) {
    return unchanged(data);
  }
  return unchanged({ ...data, blubbelsHighScore: normalizeScore(score) });
}

function recordPlopScore(data: AppData, score: number): Transition {
  if (!isNewBestScore(data.plopHighScore, score)) {
    return unchanged(data);
  }
  return unchanged({ ...data, plopHighScore: normalizeScore(score) });
}

function updateHistory(data: AppData, history: AppData['history']): Transition {
  return unchanged(history === data.history ? data : { ...data, history });
}

export function reduceApp(data: AppData, action: AppAction): Transition {
  switch (action.type) {
    case 'updateSettings':
      return updateSettings(data, action.patch);
    case 'addFavorite': {
      const time = validTime(action.time);
      return time === null ? unchanged(data) : updateHistory(data, addFavorite(data.history, time));
    }
    case 'removeHistoryItem':
      return updateHistory(data, removeHistoryItem(data.history, action.list, action.key));
    case 'clearHistory': {
      const empty = Object.keys(data.history.used).length === 0;
      return empty ? unchanged(data) : updateHistory(data, clearHistory(data.history));
    }
    case 'recordBlubbelsScore':
      return recordBlubbelsScore(data, action.score);
    case 'recordPlopScore':
      return recordPlopScore(data, action.score);
    case 'syncRingOptions':
      return { data, effects: [{ type: 'configure', options: ringOptionsFor(data.settings) }] };
    default:
      return reduceAlarms(data, action);
  }
}
