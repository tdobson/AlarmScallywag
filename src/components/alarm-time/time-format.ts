/**
 * @fileoverview How the alarm list and the editor write an alarm time: "07:30" on a 24 hour phone,
 * "7:30" with "AM" on a 12 hour one, and the sentence a screen reader says about it.
 */
import { timeKey } from '@/core/alarm/time';
import type { AlarmTime } from '@/types/alarm.types';

export interface FormattedTime {
  /** "07:30" or "7:30". */
  time: string;
  /** "AM" or "PM" on a 12 hour clock, else null. */
  period: 'AM' | 'PM' | null;
}

export function formatAlarmTime(time: AlarmTime, uses24Hour: boolean): FormattedTime {
  if (uses24Hour) {
    return { time: timeKey(time), period: null };
  }
  const hours12 = time.hours % 12 === 0 ? 12 : time.hours % 12;
  return {
    time: `${hours12}:${String(time.minutes).padStart(2, '0')}`,
    period: time.hours < 12 ? 'AM' : 'PM',
  };
}

/** "07:30" or "7:30 AM". */
export function alarmTimeText(time: AlarmTime, uses24Hour: boolean): string {
  const { time: text, period } = formatAlarmTime(time, uses24Hour);
  return period === null ? text : `${text} ${period}`;
}

/** What a screen reader says about the big time: "Alarm time, 07:30, double tap to change". */
export function alarmTimeLabel(time: AlarmTime, uses24Hour: boolean): string {
  return `Alarm time, ${alarmTimeText(time, uses24Hour)}, double tap to change`;
}

function onDay(day: Date, time: AlarmTime): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.hours, time.minutes, 0, 0);
}

/**
 * A Date today at `time`, the value the system time pickers start from. On the night the clocks go
 * forward, 01:30 does not exist today (the Date would read 02:30), so that time is taken from
 * tomorrow instead: the picker must open on the alarm time, not an hour later.
 */
export function dateAt(time: AlarmTime, today: Date = new Date()): Date {
  const date = onDay(today, time);
  if (date.getHours() === time.hours && date.getMinutes() === time.minutes) {
    return date;
  }
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  return onDay(tomorrow, time);
}

/** The hours and minutes a time picker settled on. */
export function timeOf(date: Date): AlarmTime {
  return { hours: date.getHours(), minutes: date.getMinutes() };
}
