/**
 * @fileoverview The alarm list part of the app data reducer: adding, changing, switching and
 * deleting alarms, a ring that is over, and the check on launch. Pure, never mutates its input,
 * and an action that changes nothing returns the data it was given (same object).
 *
 * History follows legacy/maemo/src/mainwindow.cpp (setEvilAlarm, unsetEvilAlarm, setUIAlarm),
 * for each alarm:
 * - switching on counts the time in history, switching off (or deleting it while on) uncounts it;
 * - a new time while on uncounts the old time and counts the new one;
 * - a ring that is over leaves the count alone (the alarm was used).
 * Every change to an alarm that is or was on hands the whole schedule to the platform again.
 *
 * Ported from EvilAlarm's src/mainwindow.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import {
  alarmFromDraft,
  isValidAlarmId,
  normalizeRepeatDays,
  sanitizeLabel,
} from '@/core/alarm/alarms';
import { recordAlarmSet, unrecordAlarmSet } from '@/core/alarm/history';
import { isRepeating, nextTrigger } from '@/core/alarm/schedule';
import { parseTimeKey, timeKey } from '@/core/alarm/time';
import type {
  Alarm,
  AlarmDraft,
  AlarmHistory,
  AlarmModuleId,
  AlarmPatch,
  AlarmTime,
} from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import { reconcileAlarms, scheduleEffects, type Transition } from './alarm-schedule';

/**
 * alarmFinished leaves a one-shot alarm on while it is still more than this far in the future:
 * the ring that finished cannot have been this alarm's (a late message).
 */
export const FINISH_SLACK_MS = 60_000;

const MODULE_IDS: readonly AlarmModuleId[] = ['normal', 'blubbels', 'movement'];

export type AlarmAction =
  | { type: 'addAlarm'; id: string; draft: AlarmDraft; now: number }
  | { type: 'updateAlarm'; id: string; patch: AlarmPatch; now: number }
  | { type: 'setAlarmEnabled'; id: string; enabled: boolean; now: number }
  | { type: 'deleteAlarm'; id: string; now: number }
  | { type: 'setAlarmFromHistory'; id: string; time: AlarmTime; now: number }
  /** A real ring is over. alarmId null: its alarm is not known, so every due one-shot is over. */
  | { type: 'alarmFinished'; alarmId: string | null; now: number }
  /** Launch and back in the foreground (see reconcileAlarms). */
  | { type: 'reconcileAlarms'; now: number; activeAlarmIds: readonly (string | null)[] };

/** The time with whole hours 0..23 and minutes 0..59, or null for anything else. */
export function validTime(time: AlarmTime): AlarmTime | null {
  return parseTimeKey(timeKey(time));
}

function sameTime(a: AlarmTime, b: AlarmTime): boolean {
  return a.hours === b.hours && a.minutes === b.minutes;
}

function sameDays(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((day, i) => day === b[i]);
}

function sameAlarm(a: Alarm, b: Alarm): boolean {
  return (
    a.enabled === b.enabled &&
    sameTime(a.time, b.time) &&
    sameDays(a.repeatDays, b.repeatDays) &&
    a.module === b.module &&
    a.label === b.label
  );
}

/** The patch applied with every field checked; a field with a bad value is left as it was. */
function applyPatch(alarm: Alarm, patch: AlarmPatch): Alarm {
  const time = patch.time === undefined ? null : validTime(patch.time);
  const module = MODULE_IDS.find((id) => id === patch.module);
  return {
    ...alarm,
    time: time ?? alarm.time,
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : alarm.enabled,
    repeatDays:
      patch.repeatDays === undefined ? alarm.repeatDays : normalizeRepeatDays(patch.repeatDays),
    module: module ?? alarm.module,
    label: patch.label === undefined ? alarm.label : sanitizeLabel(patch.label),
  };
}

/**
 * The trigger of `next`, changed from `before`: only a one-shot alarm that is on has one. It keeps
 * its trigger while it stays a one-shot alarm on at the same time; with `rearm` (setUIAlarm) only
 * while that trigger is still ahead. Otherwise it is the alarm's next time.
 */
function triggerAfter(before: Alarm, next: Alarm, now: number, rearm: boolean): number | null {
  if (!next.enabled || isRepeating(next)) {
    return null;
  }
  const kept = before.enabled && !isRepeating(before) && sameTime(before.time, next.time);
  const trigger = before.triggerAt;
  if (kept && trigger !== null && (!rearm || trigger > now)) {
    return trigger;
  }
  return nextTrigger(next, now);
}

/** History counts as in mainwindow.cpp: off uncounts, on counts, a new time while on moves. */
function historyAfter(history: AlarmHistory, before: Alarm, next: Alarm, rearm: boolean) {
  const moved = rearm || !sameTime(before.time, next.time);
  const uncounted =
    before.enabled && (moved || !next.enabled) ? unrecordAlarmSet(history, before.time) : history;
  return next.enabled && (moved || !before.enabled)
    ? recordAlarmSet(uncounted, next.time)
    : uncounted;
}

function unchanged(data: AppData): Transition {
  return { data, effects: [] };
}

/** The data with the alarms (and history) replaced; the schedule goes out when `reschedule`. */
function withAlarms(
  data: AppData,
  alarms: Alarm[],
  history: AlarmHistory,
  now: number,
  reschedule: boolean,
): Transition {
  const next = { ...data, alarms, history };
  return { data: next, effects: reschedule ? scheduleEffects(next, now) : [] };
}

function replaceAlarm(alarms: readonly Alarm[], alarm: Alarm): Alarm[] {
  return alarms.map((candidate) => (candidate.id === alarm.id ? alarm : candidate));
}

/** Edits alarm `id`, working out its trigger and the history from the change. */
function changeAlarm(
  data: AppData,
  id: string,
  edit: (alarm: Alarm) => Alarm,
  now: number,
  rearm: boolean,
): Transition {
  const before = data.alarms.find((alarm) => alarm.id === id);
  if (before === undefined) {
    return unchanged(data);
  }
  const target = edit(before);
  const next = { ...target, triggerAt: triggerAfter(before, target, now, rearm) };
  if (sameAlarm(before, next) && next.triggerAt === before.triggerAt) {
    return unchanged(data);
  }
  return withAlarms(
    data,
    replaceAlarm(data.alarms, next),
    historyAfter(data.history, before, next, rearm),
    now,
    before.enabled || next.enabled,
  );
}

function addAlarm(data: AppData, id: string, draft: AlarmDraft, now: number): Transition {
  const taken = data.alarms.some((alarm) => alarm.id === id);
  const created =
    isValidAlarmId(id) && !taken ? alarmFromDraft(id, draft, data.settings.defaultModule) : null;
  if (created === null) {
    return unchanged(data);
  }
  const off: Alarm = { ...created, enabled: false };
  const alarm = { ...created, triggerAt: triggerAfter(off, created, now, true) };
  return withAlarms(
    data,
    [...data.alarms, alarm],
    historyAfter(data.history, off, alarm, false),
    now,
    alarm.enabled,
  );
}

function deleteAlarm(data: AppData, id: string, now: number): Transition {
  const alarm = data.alarms.find((candidate) => candidate.id === id);
  if (alarm === undefined) {
    return unchanged(data);
  }
  const alarms = data.alarms.filter((candidate) => candidate.id !== id);
  const history = alarm.enabled ? unrecordAlarmSet(data.history, alarm.time) : data.history;
  return withAlarms(data, alarms, history, now, alarm.enabled);
}

/** Whether `alarm` was due at the same moment as `rang`: the platform rang once for both. */
function rangTogether(alarm: Alarm, rang: Alarm | undefined): boolean {
  const { triggerAt } = alarm;
  return rang !== undefined && triggerAt !== null && nextTrigger(rang, triggerAt - 1) === triggerAt;
}

/**
 * Whether a ring that is over was this one-shot alarm's, which then goes off: the alarm that rang,
 * another one-shot due at the same minute, or every due one-shot when the ring names no alarm.
 */
function finishes(alarm: Alarm, rang: Alarm | undefined, alarmId: string | null, now: number) {
  if (!alarm.enabled || isRepeating(alarm)) {
    return false;
  }
  const due = alarm.triggerAt === null || alarm.triggerAt <= now + FINISH_SLACK_MS;
  if (alarmId === null) {
    return alarm.triggerAt !== null && due;
  }
  return due && (alarm.id === alarmId || rangTogether(alarm, rang));
}

/** A ring is over: its one-shot alarm goes off (still counted), and everything is rescheduled. */
function alarmFinished(data: AppData, alarmId: string | null, now: number): Transition {
  const rang = data.alarms.find((alarm) => alarm.id === alarmId);
  let changed = false;
  const alarms = data.alarms.map((alarm) => {
    if (!finishes(alarm, rang, alarmId, now)) {
      return alarm;
    }
    changed = true;
    return { ...alarm, enabled: false, triggerAt: null };
  });
  const next = changed ? { ...data, alarms } : data;
  return { data: next, effects: scheduleEffects(next, now) };
}

function reconcile(
  data: AppData,
  now: number,
  activeAlarmIds: readonly (string | null)[],
): Transition {
  const alarms = reconcileAlarms(data.alarms, { now, activeAlarmIds });
  const next = alarms === data.alarms ? data : { ...data, alarms };
  return { data: next, effects: scheduleEffects(next, now) };
}

export function reduceAlarms(data: AppData, action: AlarmAction): Transition {
  switch (action.type) {
    case 'addAlarm':
      return addAlarm(data, action.id, action.draft, action.now);
    case 'updateAlarm':
      return changeAlarm(
        data,
        action.id,
        (alarm) => applyPatch(alarm, action.patch),
        action.now,
        false,
      );
    case 'setAlarmEnabled':
      return changeAlarm(
        data,
        action.id,
        (alarm) => applyPatch(alarm, { enabled: action.enabled }),
        action.now,
        false,
      );
    case 'deleteAlarm':
      return deleteAlarm(data, action.id, action.now);
    case 'setAlarmFromHistory':
      if (validTime(action.time) === null) {
        return unchanged(data);
      }
      return changeAlarm(
        data,
        action.id,
        (alarm) => applyPatch(alarm, { time: action.time, enabled: true }),
        action.now,
        true,
      );
    case 'alarmFinished':
      return alarmFinished(data, action.alarmId, action.now);
    case 'reconcileAlarms':
      return reconcile(data, action.now, action.activeAlarmIds);
  }
}
