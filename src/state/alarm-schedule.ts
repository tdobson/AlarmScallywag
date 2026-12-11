/**
 * @fileoverview Alarm scheduling decisions, kept pure so they can be tested without a platform.
 *
 * The app data is the source of truth for the alarms. The platform (native AlarmManager, the web
 * tab or in-app timers) only holds a copy: the schedule from buildSchedule, every ring of every
 * alarm that is on over the next days. Every change to the alarms comes out of the reducer as a
 * list of PlatformEffects, run in order by runEffects, and each one hands the whole schedule over
 * again. On launch and whenever the app comes back to the foreground, reconcileAlarms checks the
 * one-shot alarms against the clock (and the schedule is handed over again, which also renews
 * the days ahead of a repeating alarm).
 */

import { APP_NAME } from '@/constants/brand';
import { buildSchedule, isRepeating, nextTrigger } from '@/core/alarm/schedule';
import { giveUpAfterMs } from '@/core/alarm/session';
import { MAX_RESUME_AGE_MS, MISSED_GRACE_MS } from '@/services/alarm-platform-shared';
import type { Alarm, AlarmSettings, AlarmTime, SessionState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform, RingOptions, ScheduledRing } from '@/types/platform.types';

/** How a scheduled ring rings: the settings the platform remembers (configure()). */
export type RingConfig = Omit<RingOptions, 'test' | 'source'>;

/** What the platform has to do after a change to the app data. Run in list order. */
export type PlatformEffect =
  | { type: 'configure'; options: RingConfig }
  | { type: 'schedule'; rings: ScheduledRing[] };

/** The result of a change to the app data: the new data and what the platform has to do. */
export interface Transition {
  data: AppData;
  effects: PlatformEffect[];
}

/**
 * A one-shot alarm whose trigger time is further in the past than this, while it is not the one
 * ringing, was used or missed. Same limit as the platforms use for dropping missed alarms.
 */
export const STALE_ALARM_MS = MISSED_GRACE_MS;

/** How a scheduled alarm rings: the settings the platform needs to remember. */
export function ringOptionsFor(settings: AlarmSettings): RingConfig {
  return {
    volume: settings.maxVolumePct / 100,
    vibrate: settings.useVibration,
    sound: settings.sound,
    timeoutMs: giveUpAfterMs(settings),
  };
}

/** Configure first, so the alarms ring with the current settings, then hand over the schedule. */
export function scheduleEffects(
  data: Pick<AppData, 'settings' | 'alarms'>,
  now: number,
): PlatformEffect[] {
  return [
    { type: 'configure', options: ringOptionsFor(data.settings) },
    { type: 'schedule', rings: buildSchedule(data.alarms, now) },
  ];
}

/**
 * A real (not test) ring that is still going on or snoozing, as saved by the session provider.
 * Very old leftovers do not count, so a stale blob can never keep an alarm on forever.
 */
export function isUnfinishedSession(session: SessionState | null, now: number): boolean {
  if (session === null || session.test || session.phase === 'dismissed') {
    return false;
  }
  return now - session.startedAt <= MAX_RESUME_AGE_MS;
}

export interface ReconcileInput {
  now: number;
  /**
   * The alarms whose ring is in progress: the platform's real ring and the unfinished stored
   * session. A null id (a ring from an older build, whose alarm is not known) keeps every
   * one-shot alarm from expiring.
   */
  activeAlarmIds: readonly (string | null)[];
}

/** Longest wait for a one-shot alarm: a day, plus the hour the clocks go back in autumn. */
const MAX_LEAD_MS = 25 * 60 * 60 * 1000;

/**
 * Whether a future trigger still reads `time` on the wall clock and is no more than a day away.
 * The second pass of the repeated autumn hour is such a trigger even when nextTriggerAt, asked
 * during the first pass, would pick tomorrow.
 */
function isOccurrenceOf(time: AlarmTime, triggerAt: number, now: number): boolean {
  const wall = new Date(triggerAt);
  const sameTime = wall.getHours() === time.hours && wall.getMinutes() === time.minutes;
  return sameTime && triggerAt - now <= MAX_LEAD_MS;
}

function isActive(alarm: Alarm, input: ReconcileInput): boolean {
  return input.activeAlarmIds.some((id) => id === null || id === alarm.id);
}

/** The alarm's own ring is in progress (a ring whose alarm is not known does not count). */
function isRinging(alarm: Alarm, input: ReconcileInput): boolean {
  return input.activeAlarmIds.some((id) => id === alarm.id);
}

/** One one-shot alarm that is on, checked against the clock (see reconcileAlarms). */
function reconcileOneShot(alarm: Alarm, input: ReconcileInput): Alarm {
  const { now } = input;
  const expected = nextTrigger(alarm, now);
  if (alarm.triggerAt === null) {
    return { ...alarm, triggerAt: expected };
  }
  if (alarm.triggerAt > now) {
    const kept = alarm.triggerAt === expected || isOccurrenceOf(alarm.time, alarm.triggerAt, now);
    if (kept) {
      return alarm;
    }
    // Ringing already: the platform rang it at its time in a new time zone, so it is due now.
    return { ...alarm, triggerAt: isRinging(alarm, input) ? now : expected };
  }
  const stale = now - alarm.triggerAt > STALE_ALARM_MS;
  return stale && !isActive(alarm, input) ? { ...alarm, enabled: false, triggerAt: null } : alarm;
}

/**
 * The one-shot alarms checked on launch or on returning to the foreground:
 * - a future trigger that no longer matches the wall-clock time (time zone or daylight saving
 *   change) moves to the alarm's next time, or to now while that alarm rings (the platform rang
 *   it at its time in the new zone, so the ring in progress is the one it was set for, and it
 *   goes off when that ring is over);
 * - a trigger well in the past, while that alarm is not the one ringing, was used or missed, so
 *   the alarm goes off (it stays counted in history, as a used alarm does);
 * - one that is on without a trigger time (a damaged save) gets one.
 * Repeating alarms need nothing: their rings come from the clock. Returns `alarms` itself when
 * nothing changes.
 */
export function reconcileAlarms(alarms: Alarm[], input: ReconcileInput): Alarm[] {
  let changed = false;
  const next = alarms.map((alarm) => {
    if (!alarm.enabled || isRepeating(alarm)) {
      return alarm;
    }
    const checked = reconcileOneShot(alarm, input);
    changed ||= checked !== alarm;
    return checked;
  });
  return changed ? next : alarms;
}

async function runEffect(platform: AlarmPlatform, effect: PlatformEffect): Promise<void> {
  switch (effect.type) {
    case 'configure':
      return platform.configure(effect.options);
    case 'schedule':
      return platform.scheduleAlarms(effect.rings);
  }
}

/**
 * Runs the effects one after the other. A failing effect is logged and the rest still run: an
 * alarm with the default sound is better than no alarm.
 */
export async function runEffects(
  platform: AlarmPlatform,
  effects: readonly PlatformEffect[],
): Promise<void> {
  for (const effect of effects) {
    try {
      await runEffect(platform, effect);
    } catch (error) {
      console.warn(`${APP_NAME}: platform ${effect.type} failed`, error);
    }
  }
}

export interface EffectQueue {
  /** Queues the effects behind everything queued before. Resolves when they have run. */
  run(effects: readonly PlatformEffect[]): Promise<void>;
}

/** Keeps platform calls in dispatch order even when the platform answers slowly. */
export function createEffectQueue(platform: AlarmPlatform): EffectQueue {
  let tail: Promise<void> = Promise.resolve();
  return {
    run(effects) {
      if (effects.length === 0) {
        return tail;
      }
      tail = tail.then(() => runEffects(platform, effects));
      return tail;
    },
  };
}
