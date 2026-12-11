/**
 * @fileoverview What the alarm list says: the header about the soonest alarm ("Alarm in 7 hours
 * 12 minutes" over "Tomorrow, 07:00"), and on each card when it rings, its type, and what a
 * screen reader says about it.
 */
import { alarmTimeText } from '@/components/alarm-time/time-format';
import { repeatSummary, ringDayText } from '@/core/alarm/days';
import { isRepeating, nextTrigger, upcomingRing, upcomingTrigger } from '@/core/alarm/schedule';
import { MODULES } from '@/core/alarm/settings';
import { timeLeftText } from '@/core/alarm/time';
import type { Alarm, AlarmModuleId, AlarmTime, Weekday } from '@/types/alarm.types';

/** How times and days are written on this phone. */
export interface ListFormat {
  uses24Hour: boolean;
  firstDay: Weekday;
}

/** "Bubble game", "Normal", "Movement". */
export function alarmTypeName(module: AlarmModuleId): string {
  return MODULES.find((info) => info.id === module)?.name ?? module;
}

export interface NextAlarmText {
  title: string;
  /** When it rings, e.g. "Tomorrow, 07:00"; null when nothing rings. */
  subtitle: string | null;
}

function wallTime(at: number): AlarmTime {
  const date = new Date(at);
  return { hours: date.getHours(), minutes: date.getMinutes() };
}

/** The header of the list, as in Samsung's alarm tab. */
export function nextAlarmText(
  alarms: readonly Alarm[],
  now: number,
  uses24Hour: boolean,
): NextAlarmText {
  if (alarms.length === 0) {
    return { title: 'No alarms', subtitle: null };
  }
  const next = upcomingRing(alarms, now);
  if (next === null) {
    return { title: 'All alarms are off', subtitle: null };
  }
  const { triggerAt } = next;
  return {
    title: `Alarm in ${timeLeftText(triggerAt, now)}`,
    subtitle: `${ringDayText(triggerAt, now)}, ${alarmTimeText(wallTime(triggerAt), uses24Hour)}`,
  };
}

/**
 * The day a one-shot alarm rings: "Today", "Tomorrow" or "Mon 14 Dec". One that is off says when
 * it would ring if it were switched on now.
 */
export function oneShotDayText(alarm: Alarm, now: number): string {
  return ringDayText(upcomingTrigger(alarm, now) ?? nextTrigger(alarm, now), now);
}

/** When the alarm rings, in words: its repeat days ("Weekdays") or its day ("Tomorrow"). */
export function whenText(alarm: Alarm, now: number, firstDay: Weekday): string {
  return isRepeating(alarm)
    ? repeatSummary(alarm.repeatDays, firstDay)
    : oneShotDayText(alarm, now);
}

/** What a screen reader says about a card: "07:30, Work, Weekdays, Bubble game". */
export function alarmCardLabel(alarm: Alarm, now: number, format: ListFormat): string {
  return [
    alarmTimeText(alarm.time, format.uses24Hour),
    alarm.label,
    whenText(alarm, now, format.firstDay),
    alarmTypeName(alarm.module),
  ]
    .filter((part) => part !== '')
    .join(', ');
}

/** The name of a card's switch: "07:30 alarm", or "07:30 alarm, Work" with a label. */
export function alarmSwitchLabel(alarm: Alarm, uses24Hour: boolean): string {
  const name = `${alarmTimeText(alarm.time, uses24Hour)} alarm`;
  return alarm.label === '' ? name : `${name}, ${alarm.label}`;
}
