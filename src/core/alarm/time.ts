/**
 * @fileoverview Alarm time maths and the text the UI shows about time.
 * Ported from legacy/maemo/src/daemon.cpp; the time left until the alarm grew out of
 * qml/AlarmSettings.qml (updateUntilAlarm).
 * All local-time maths goes through the JS Date constructor, so daylight saving changes
 * behave as they do on the phone: a time skipped in spring moves forward, and a time that
 * happens twice in autumn means the second one (as daemon.cpp decided).
 *
 * Ported from EvilAlarm's src/daemon.cpp, Copyright (C) 2010 Christian Pulvermacher, and
 * qml/AlarmSettings.qml, Copyright (C) 2011 Olli Savolainen, both GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import type { AlarmTime } from '@/types/alarm.types';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MINUTES_PER_DAY = 24 * 60;
const TIME_KEY_PATTERN = /^(\d{2}):(\d{2})$/;

function minutesOfDay(hours: number, minutes: number): number {
  return hours * 60 + minutes;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** Local wall time `time` on the day `dayOffset` days after `day`, as epoch ms. */
function localTimeOn(day: Date, dayOffset: number, time: AlarmTime): number {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() + dayOffset,
    time.hours,
    time.minutes,
    0,
    0,
  ).getTime();
}

/**
 * Epoch ms of wall time `time` on the day `dayOffset` days after `day`'s date. A time skipped in
 * spring moves forward; a time that happens twice in autumn means the second one (daemon.cpp).
 */
export function occurrenceOn(day: Date, dayOffset: number, time: AlarmTime): number {
  const first = localTimeOn(day, dayOffset, time);
  // JS Date picks the first of two equal wall times. daemon.cpp: if the wall time one hour
  // later is two real hours away, the clocks go back in between, so take the second one.
  const hourLater = localTimeOn(day, dayOffset, { hours: time.hours + 1, minutes: time.minutes });
  return hourLater - first === 2 * MS_PER_HOUR ? first + MS_PER_HOUR : first;
}

/** 0 when `time` is still ahead today (to the minute), else 1: the first day it can ring on. */
export function firstDayOffset(time: AlarmTime, now: Date): number {
  const alarmMinutes = minutesOfDay(time.hours, time.minutes);
  return minutesOfDay(now.getHours(), now.getMinutes()) >= alarmMinutes ? 1 : 0;
}

/** The day of the week (0 is Sunday) of the day `dayOffset` days after `day`'s date. */
export function weekdayOn(day: Date, dayOffset: number): number {
  // Noon, so a daylight saving change at midnight cannot move it to another day.
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + dayOffset, 12).getDay();
}

/** Epoch ms of the next occurrence: today if now (to the minute) is before it, else tomorrow. */
export function nextTriggerAt(time: AlarmTime, now: Date): number {
  return occurrenceOn(now, firstDayOffset(time, now), time);
}

/** The time that will actually ring (a time skipped by a DST change moves forward, as in the QML). */
export function effectiveAlarmTime(time: AlarmTime, now: Date): AlarmTime {
  const trigger = new Date(nextTriggerAt(time, now));
  return { hours: trigger.getHours(), minutes: trigger.getMinutes() };
}

/**
 * How long until `triggerAt`, as in "Alarm in 7 hours 12 minutes". The original said "Until
 * alarm: 9 hours 36 minutes" (updateUntilAlarm, hours and minutes, rounded down). Alarms can now
 * be days away, so this counts days too and, as Android's own clock app does, rounds up to the
 * next whole minute, leaves out the parts that are zero, and says "less than a minute" at the end.
 */
export function timeLeftText(triggerAt: number, now: number): string {
  const ms = triggerAt - now;
  if (ms < MS_PER_MINUTE) {
    return 'less than a minute';
  }
  const totalMinutes = Math.ceil(ms / MS_PER_MINUTE);
  const parts: [number, string][] = [
    [Math.floor(totalMinutes / MINUTES_PER_DAY), 'day'],
    [Math.floor(totalMinutes / 60) % 24, 'hour'],
    [totalMinutes % 60, 'minute'],
  ];
  return parts
    .filter(([count]) => count > 0)
    .map(([count, word]) => plural(count, word))
    .join(' ');
}

/** "4 min, 59 s remaining", "Snooze: 9 min, 2 s remaining", "59 s remaining". */
export function remainingText(seconds: number, snoozing: boolean): string {
  const total = Math.max(0, Math.floor(seconds));
  const parts: string[] = [];
  if (snoozing) {
    parts.push('Snooze: ');
  }
  if (total >= 60) {
    parts.push(`${Math.floor(total / 60)} min, `);
  }
  if (total > 0) {
    parts.push(`${total % 60} s remaining`);
  }
  return parts.join('');
}

/** "07:05" */
export function timeKey(time: AlarmTime): string {
  return `${pad2(time.hours)}:${pad2(time.minutes)}`;
}

/** Inverse of timeKey; null when malformed. */
export function parseTimeKey(key: string): AlarmTime | null {
  const match = TIME_KEY_PATTERN.exec(key);
  if (match === null) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return null;
  }
  return { hours, minutes };
}

/** Wall clock as on the N900: 24 hour "18:07". */
export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}
