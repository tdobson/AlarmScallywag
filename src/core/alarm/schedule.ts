/**
 * @fileoverview When alarms ring: the next ring of one alarm (once, or on its repeat days), the
 * soonest ring of them all ("Alarm in 7 hours 12 minutes"), and the schedule the platform gets.
 * Local wall-clock maths goes through time.ts, so daylight saving changes and month ends behave
 * as they do for the one-shot alarm of the original (daemon.cpp).
 *
 * The original had one one-shot alarm (alarmd's event was gone once it had rung); repeat days
 * and several alarms are new in this port.
 */
import type { Alarm } from '@/types/alarm.types';
import type { ScheduledRing } from '@/types/platform.types';
import { nextTriggerAt, occurrenceOn, weekdayOn } from './time';

/**
 * How many days of rings of a repeating alarm the platform gets, so a repeating alarm keeps
 * ringing for a week even if the app is not opened. Every ring the app handles renews them.
 */
export const SCHEDULE_DAYS = 8;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** A week and a day: every weekday comes up, and today's again after its time today has passed. */
const SEARCH_DAYS = 8;

type AlarmTiming = Pick<Alarm, 'time' | 'repeatDays'>;

export function isRepeating(alarm: Pick<Alarm, 'repeatDays'>): boolean {
  return alarm.repeatDays.length > 0;
}

/**
 * The rings of a repeating alarm on the `days` days from today, in order, leaving out those at or
 * before `now`. Today's ring is compared as a moment, not as a time of day, so on the nights the
 * clocks change it still counts while it is ahead: the second pass of the repeated autumn hour,
 * and a time skipped in spring that rings an hour later.
 */
function repeatingTriggers(alarm: AlarmTiming, now: number, days: number): number[] {
  const today = new Date(now);
  const triggers: number[] = [];
  for (let offset = 0; offset < days; offset++) {
    const weekday = weekdayOn(today, offset);
    const at = occurrenceOn(today, offset, alarm.time);
    if (alarm.repeatDays.some((day) => day === weekday) && at > now) {
      triggers.push(at);
    }
  }
  return triggers;
}

/**
 * Epoch ms the alarm would ring next if it were switched on now: a one-shot alarm today while
 * its time is ahead (to the minute), else tomorrow; a repeating alarm on the next of its days.
 * Ignores `enabled` and the stored trigger.
 */
export function nextTrigger(alarm: AlarmTiming, now: number): number {
  const fromNow = new Date(now);
  if (!isRepeating(alarm)) {
    return nextTriggerAt(alarm.time, fromNow);
  }
  return repeatingTriggers(alarm, now, SEARCH_DAYS)[0] ?? nextTriggerAt(alarm.time, fromNow);
}

/**
 * When this alarm rings next as things stand, or null: it is off, or it is a one-shot alarm
 * whose time has come (it is ringing, or was missed). A one-shot alarm rings at its stored
 * trigger; one that has lost it (a damaged save) at its next time.
 */
export function upcomingTrigger(alarm: Alarm, now: number): number | null {
  if (!alarm.enabled) {
    return null;
  }
  if (isRepeating(alarm)) {
    return nextTrigger(alarm, now);
  }
  if (alarm.triggerAt === null) {
    return nextTrigger(alarm, now);
  }
  return alarm.triggerAt > now ? alarm.triggerAt : null;
}

export interface UpcomingRing {
  alarm: Alarm;
  triggerAt: number;
}

/** The soonest ring of all the alarms that are on, or null. A tie goes to the earlier alarm. */
export function upcomingRing(alarms: readonly Alarm[], now: number): UpcomingRing | null {
  let soonest: UpcomingRing | null = null;
  for (const alarm of alarms) {
    const triggerAt = upcomingTrigger(alarm, now);
    if (triggerAt !== null && (soonest === null || triggerAt < soonest.triggerAt)) {
      soonest = { alarm, triggerAt };
    }
  }
  return soonest;
}

function ringOf(alarm: Alarm, triggerAt: number): ScheduledRing {
  return {
    alarmId: alarm.id,
    triggerAt,
    module: alarm.module,
    repeating: isRepeating(alarm),
    label: alarm.label,
  };
}

function ringsOf(alarm: Alarm, now: number, days: number): ScheduledRing[] {
  if (!alarm.enabled) {
    return [];
  }
  if (isRepeating(alarm)) {
    const until = now + days * MS_PER_DAY;
    return repeatingTriggers(alarm, now, days + 1)
      .filter((at) => at <= until)
      .map((at) => ringOf(alarm, at));
  }
  const triggerAt = upcomingTrigger(alarm, now);
  return triggerAt === null ? [] : [ringOf(alarm, triggerAt)];
}

/**
 * What the platform should hold: for every alarm that is on its next ring, and for a repeating
 * alarm every ring in the next `days` days. Sorted by time (a tie keeps the list order).
 */
export function buildSchedule(
  alarms: readonly Alarm[],
  now: number,
  days: number = SCHEDULE_DAYS,
): ScheduledRing[] {
  return alarms
    .flatMap((alarm) => ringsOf(alarm, now, days))
    .sort((a, b) => a.triggerAt - b.triggerAt);
}
