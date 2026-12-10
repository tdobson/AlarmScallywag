/**
 * @fileoverview The app data reducer: every change to the persisted data, and the platform calls
 * it needs. Pure: given the same data and action it returns the same result, and it never mutates
 * its input. An action that changes nothing returns the data it was given (same object).
 *
 * Alarm rules from legacy/maemo/src/mainwindow.cpp (setEvilAlarm, unsetEvilAlarm, setUIAlarm):
 * - switching on counts the time in history, switching off uncounts it;
 * - a new time while on uncounts the old time and counts the new one;
 * - setting the same time again while on does nothing;
 * - a ring that finished leaves the count alone (the alarm was used).
 *
 * Ported from EvilAlarm's src/mainwindow.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import {
  addFavorite,
  clearHistory,
  recordAlarmSet,
  removeHistoryItem,
  unrecordAlarmSet,
} from '@/core/alarm/history';
import { sanitizeSettings } from '@/core/alarm/settings';
import { nextTriggerAt, parseTimeKey, timeKey } from '@/core/alarm/time';
import type { AlarmSettings, AlarmTime } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import {
  type PlatformEffect,
  type ReconcileAction,
  ringOptionsFor,
  scheduleEffects,
} from './alarm-schedule';

/**
 * alarmFinished is ignored while the alarm is still more than this far in the future: the ring
 * that finished cannot have been this alarm (a test ring, or a late message).
 */
export const FINISH_SLACK_MS = 60_000;

export type AppAction =
  | { type: 'setAlarmTime'; time: AlarmTime; now: number }
  | { type: 'setAlarmEnabled'; enabled: boolean; now: number }
  | { type: 'setAlarmFromHistory'; time: AlarmTime; now: number }
  | { type: 'updateSettings'; patch: Partial<AlarmSettings> }
  | { type: 'addFavorite'; time: AlarmTime }
  | { type: 'removeHistoryItem'; list: 'used' | 'favorites'; key: string }
  | { type: 'clearHistory' }
  | { type: 'recordBlubbelsScore'; score: number }
  | { type: 'recordPlopScore'; score: number }
  | { type: 'alarmFinished'; now: number }
  /** Launch only: tell the platform how to ring, whatever the alarm state. */
  | { type: 'syncRingOptions' }
  | ReconcileAction;

export interface Transition {
  data: AppData;
  effects: PlatformEffect[];
}

const NO_EFFECTS: PlatformEffect[] = [];

function unchanged(data: AppData): Transition {
  return { data, effects: NO_EFFECTS };
}

/** The time with whole hours 0..23 and minutes 0..59, or null for anything else. */
export function validTime(time: AlarmTime): AlarmTime | null {
  return parseTimeKey(timeKey(time));
}

function sameTime(a: AlarmTime, b: AlarmTime): boolean {
  return a.hours === b.hours && a.minutes === b.minutes;
}

/** Switch on at `time`: count it, compute the trigger, configure and schedule. */
function switchOn(data: AppData, time: AlarmTime, now: number): Transition {
  const triggerAt = nextTriggerAt(time, new Date(now));
  return {
    data: {
      ...data,
      alarm: { time, enabled: true, triggerAt },
      history: recordAlarmSet(data.history, time),
    },
    effects: scheduleEffects(data.settings, triggerAt),
  };
}

/** The alarm as if switched off by the user: uncounted, no trigger. */
function withoutAlarm(data: AppData): AppData {
  return {
    ...data,
    alarm: { ...data.alarm, enabled: false, triggerAt: null },
    history: unrecordAlarmSet(data.history, data.alarm.time),
  };
}

function setAlarmEnabled(data: AppData, enabled: boolean, now: number): Transition {
  if (enabled === data.alarm.enabled) {
    return unchanged(data);
  }
  if (enabled) {
    return switchOn(data, data.alarm.time, now);
  }
  return { data: withoutAlarm(data), effects: [{ type: 'cancel' }] };
}

function setAlarmTime(data: AppData, input: AlarmTime, now: number): Transition {
  const time = validTime(input);
  if (time === null || sameTime(time, data.alarm.time)) {
    return unchanged(data);
  }
  if (!data.alarm.enabled) {
    return { data: { ...data, alarm: { ...data.alarm, time } }, effects: NO_EFFECTS };
  }
  return switchOn(withoutAlarm(data), time, now);
}

/** setUIAlarm: switch the old alarm off (if on), then on at the chosen time. */
function setAlarmFromHistory(data: AppData, input: AlarmTime, now: number): Transition {
  const time = validTime(input);
  if (time === null) {
    return unchanged(data);
  }
  const base = data.alarm.enabled ? withoutAlarm(data) : data;
  return switchOn(base, time, now);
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

/** The one-shot alarm rang and was dismissed: off, still counted in history. */
function alarmFinished(data: AppData, now: number): Transition {
  const { alarm } = data;
  if (!alarm.enabled || (alarm.triggerAt !== null && alarm.triggerAt > now + FINISH_SLACK_MS)) {
    return unchanged(data);
  }
  return {
    data: { ...data, alarm: { ...alarm, enabled: false, triggerAt: null } },
    effects: [{ type: 'cancel' }],
  };
}

/**
 * Used or missed while the app was away. No cancel: whatever the platform still holds may be a
 * snooze of a ring in progress, and a fired one-shot alarm is gone from the platform anyway.
 */
function alarmExpired(data: AppData): Transition {
  if (!data.alarm.enabled) {
    return unchanged(data);
  }
  return unchanged({ ...data, alarm: { ...data.alarm, enabled: false, triggerAt: null } });
}

function rescheduleAlarm(data: AppData, triggerAt: number): Transition {
  if (!data.alarm.enabled) {
    return unchanged(data);
  }
  const next =
    data.alarm.triggerAt === triggerAt ? data : { ...data, alarm: { ...data.alarm, triggerAt } };
  return { data: next, effects: scheduleEffects(data.settings, triggerAt) };
}

function updateHistory(data: AppData, history: AppData['history']): Transition {
  return unchanged(history === data.history ? data : { ...data, history });
}

export function reduceApp(data: AppData, action: AppAction): Transition {
  switch (action.type) {
    case 'setAlarmTime':
      return setAlarmTime(data, action.time, action.now);
    case 'setAlarmEnabled':
      return setAlarmEnabled(data, action.enabled, action.now);
    case 'setAlarmFromHistory':
      return setAlarmFromHistory(data, action.time, action.now);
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
    case 'alarmFinished':
      return alarmFinished(data, action.now);
    case 'syncRingOptions':
      return { data, effects: [{ type: 'configure', options: ringOptionsFor(data.settings) }] };
    case 'rescheduleAlarm':
      return rescheduleAlarm(data, action.triggerAt);
    case 'alarmExpired':
      return alarmExpired(data);
  }
}
