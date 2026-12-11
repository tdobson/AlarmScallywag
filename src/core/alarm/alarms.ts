/**
 * @fileoverview The alarm list data: stored alarms checked field by field (bad entries dropped,
 * ids unique), the single one-shot alarm of data version 1 moved into a list, new alarms from a
 * draft, ids, which alarm type a ring plays, the order the list shows them in, and the time a new
 * alarm starts at. Nothing here throws on bad input.
 *
 * The original had one one-shot alarm and one alarm type for it (legacy/maemo/src/settings.cpp);
 * the list, repeat days and a type per alarm are new in this port.
 */
import type { Alarm, AlarmDraft, AlarmModuleId, AlarmTime, Weekday } from '@/types/alarm.types';
import type { RingSource } from '@/types/platform.types';
import {
  asFields,
  isFields,
  isFiniteNumber,
  readBoolean,
  readChoice,
  readInt,
} from './read-fields';

/** The id of the alarm a new install starts with, and of the alarm moved over from version 1. */
export const FIRST_ALARM_ID = 'alarm-1';
export const MAX_LABEL_LENGTH = 40;
const MAX_ID_LENGTH = 64;
const MODULE_IDS: readonly AlarmModuleId[] = ['normal', 'blubbels', 'movement'];
const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const DEFAULT_TIME: AlarmTime = { hours: 7, minutes: 0 };
const HOURS_RANGE = { min: 0, max: 23 };
const MINUTES_RANGE = { min: 0, max: 59 };
/** Six base-36 digits of randomness. */
const RANDOM_SPAN = 36 ** 6;

/** The days as weekday numbers 0 (Sunday) to 6, sorted, without repeats; the rest is dropped. */
export function normalizeRepeatDays(value: unknown): Weekday[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return WEEKDAYS.filter((day) => value.includes(day));
}

/** A label cut to MAX_LABEL_LENGTH characters; '' for anything that is not text. */
export function sanitizeLabel(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_LABEL_LENGTH) : '';
}

export function isValidAlarmId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

/** A whole number in the range after rounding, else null. */
function readPart(value: unknown, range: { min: number; max: number }): number | null {
  if (!isFiniteNumber(value)) {
    return null;
  }
  const rounded = Math.round(value);
  return rounded >= range.min && rounded <= range.max ? rounded : null;
}

/** A wall-clock time with whole hours 0..23 and minutes 0..59, or null. */
export function readAlarmTime(value: unknown): AlarmTime | null {
  const fields = asFields(value);
  const hours = readPart(fields.hours, HOURS_RANGE);
  const minutes = readPart(fields.minutes, MINUTES_RANGE);
  return hours === null || minutes === null ? null : { hours, minutes };
}

/** A trigger time only makes sense for a one-shot alarm that is on. */
function readTrigger(value: unknown, enabled: boolean, repeatDays: Weekday[]): number | null {
  const valid = isFiniteNumber(value) && value >= 0;
  return valid && enabled && repeatDays.length === 0 ? Math.round(value) : null;
}

/** A stored alarm checked field by field, or null when it has no usable id or time. */
export function sanitizeAlarm(input: unknown, fallbackModule: AlarmModuleId): Alarm | null {
  if (!isFields(input) || !isValidAlarmId(input.id)) {
    return null;
  }
  const time = readAlarmTime(input.time);
  if (time === null) {
    return null;
  }
  const enabled = readBoolean(input.enabled, false);
  const repeatDays = normalizeRepeatDays(input.repeatDays);
  return {
    id: input.id,
    time,
    enabled,
    repeatDays,
    module: readChoice(input.module, MODULE_IDS, fallbackModule),
    label: sanitizeLabel(input.label),
    triggerAt: readTrigger(input.triggerAt, enabled, repeatDays),
  };
}

/** A stored alarm list: entries that are not alarms are dropped, and so is a repeated id. */
export function sanitizeAlarms(input: unknown, fallbackModule: AlarmModuleId): Alarm[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const alarms: Alarm[] = [];
  const ids = new Set<string>();
  for (const entry of input) {
    const alarm = sanitizeAlarm(entry, fallbackModule);
    if (alarm !== null && !ids.has(alarm.id)) {
      ids.add(alarm.id);
      alarms.push(alarm);
    }
  }
  return alarms;
}

/** What a new install starts with: one alarm at 07:00, switched off, as the original did. */
export function defaultAlarms(module: AlarmModuleId): Alarm[] {
  return [
    {
      id: FIRST_ALARM_ID,
      time: { ...DEFAULT_TIME },
      enabled: false,
      repeatDays: [],
      module,
      label: '',
      triggerAt: null,
    },
  ];
}

/**
 * The single alarm of data version 1 ({ time, enabled, triggerAt }, its type in the settings) as
 * a list of one one-shot alarm. As version 1 did, a broken time falls back to 07:00.
 */
export function migrateSingleAlarm(input: unknown, module: AlarmModuleId): Alarm[] {
  const fields = asFields(input);
  const time = asFields(fields.time);
  const [alarm] = defaultAlarms(module);
  const enabled = readBoolean(fields.enabled, false);
  return [
    {
      ...alarm,
      time: {
        hours: readInt(time.hours, HOURS_RANGE, DEFAULT_TIME.hours),
        minutes: readInt(time.minutes, MINUTES_RANGE, DEFAULT_TIME.minutes),
      },
      enabled,
      triggerAt: readTrigger(fields.triggerAt, enabled, []),
    },
  ];
}

/**
 * A new alarm from a draft: on, once, of the fallback type and without a label unless the draft
 * says otherwise. Its trigger is left for the reducer to set. null for a bad id or time.
 */
export function alarmFromDraft(
  id: string,
  draft: AlarmDraft,
  fallbackModule: AlarmModuleId,
): Alarm | null {
  return sanitizeAlarm(
    { enabled: true, label: '', ...draft, id, triggerAt: null },
    draft.module ?? fallbackModule,
  );
}

/** A new alarm id from the time (epoch ms) and a random number 0..1, e.g. "mmk5w4g0-1x9zq3". */
export function makeAlarmId(now: number, random: number): string {
  const noise = Math.floor(Math.min(Math.max(random, 0), 0.999_999_999) * RANDOM_SPAN);
  return `${Math.max(0, Math.round(now)).toString(36)}-${noise.toString(36)}`;
}

/**
 * The type a ring plays: that of its alarm as the list has it now, else the type it was
 * scheduled with (the alarm has been deleted since), else the fallback (the default type).
 */
export function moduleForRing(
  alarms: readonly Alarm[],
  source: RingSource,
  fallback: AlarmModuleId,
): AlarmModuleId {
  const alarm = alarms.find((candidate) => candidate.id === source.alarmId);
  return alarm?.module ?? source.module ?? fallback;
}

function minuteOfDay(time: AlarmTime): number {
  return time.hours * 60 + time.minutes;
}

/**
 * The alarms in the order of their time of day, 00:00 first, as the alarm list shows them. Alarms
 * at the same time keep their list order. Returns a new array.
 */
export function sortByTimeOfDay(alarms: readonly Alarm[]): Alarm[] {
  return [...alarms].sort((a, b) => minuteOfDay(a.time) - minuteOfDay(b.time));
}

/** The time a new alarm starts at in the editor: the next whole hour after `now`. */
export function newAlarmTime(now: Date): AlarmTime {
  return { hours: (now.getHours() + 1) % 24, minutes: 0 };
}

/**
 * The one-shot alarm set for a time of day, for a time picked in Previous times without an editor
 * (the pick means "ring at the next time the clock shows it", as in the original): one that is on
 * if there is one (nothing to change), else the first in the list. Undefined when none is. A
 * repeating alarm never counts, since it may not ring at the next such time.
 */
export function oneShotAtTime(alarms: readonly Alarm[], time: AlarmTime): Alarm | undefined {
  const matches = alarms.filter(
    (alarm) => alarm.repeatDays.length === 0 && minuteOfDay(alarm.time) === minuteOfDay(time),
  );
  return matches.find((alarm) => alarm.enabled) ?? matches[0];
}
