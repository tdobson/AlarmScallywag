/**
 * @fileoverview Alarm scheduling decisions, kept pure so they can be tested without a platform.
 *
 * The app data is the source of truth for the one-shot alarm. The platform (native AlarmManager,
 * the web tab or in-app timers) only holds a copy, so every change to the alarm comes out of the
 * reducer as a list of PlatformEffects, run in order by runEffects. On launch and whenever the app
 * comes back to the foreground, reconcileAlarm compares the data with the clock and the platform.
 */

import { APP_NAME } from '@/constants/brand';
import { giveUpAfterMs } from '@/core/alarm/session';
import { nextTriggerAt } from '@/core/alarm/time';
import { MAX_RESUME_AGE_MS, MISSED_GRACE_MS } from '@/services/alarm-platform-shared';
import type { AlarmSettings, AlarmTime, SessionState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform, RingOptions } from '@/types/platform.types';

/** What the platform has to do after a change to the app data. Run in list order. */
export type PlatformEffect =
  | { type: 'configure'; options: Omit<RingOptions, 'test'> }
  | { type: 'schedule'; triggerAt: number }
  | { type: 'cancel' };

/**
 * A one-shot alarm whose trigger time is further in the past than this, while nothing rings, was
 * used or missed. Same limit as the platforms use for dropping missed alarms.
 */
export const STALE_ALARM_MS = MISSED_GRACE_MS;

/** How a scheduled alarm rings: the settings the platform needs to remember. */
export function ringOptionsFor(settings: AlarmSettings): Omit<RingOptions, 'test'> {
  return {
    volume: settings.maxVolumePct / 100,
    vibrate: settings.useVibration,
    sound: settings.sound,
    timeoutMs: giveUpAfterMs(settings),
  };
}

/** Configure first, so the alarm rings with the current settings, then schedule. */
export function scheduleEffects(settings: AlarmSettings, triggerAt: number): PlatformEffect[] {
  return [
    { type: 'configure', options: ringOptionsFor(settings) },
    { type: 'schedule', triggerAt },
  ];
}

/**
 * A real (not test) ring that is still going on or snoozing, as saved by the session provider.
 * Very old leftovers do not count, so a stale blob can never keep the alarm on forever.
 */
export function isUnfinishedSession(session: SessionState | null, now: number): boolean {
  if (session === null || session.test || session.phase === 'dismissed') {
    return false;
  }
  return now - session.startedAt <= MAX_RESUME_AGE_MS;
}

export interface ReconcileInput {
  now: number;
  /** platform.getRingingState().ringing */
  ringing: boolean;
  /** isUnfinishedSession(loadSession()) */
  sessionActive: boolean;
  /** App launch: hand a future alarm to the platform again (in-app timers do not survive). */
  launch: boolean;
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

export type ReconcileAction =
  | { type: 'rescheduleAlarm'; triggerAt: number }
  | { type: 'alarmExpired' };

/**
 * What to do with the alarm on launch or on returning to the foreground:
 * - a future alarm whose trigger no longer matches the wall-clock time (time zone or daylight
 *   saving change) is rescheduled; on launch it is handed to the platform again anyway;
 * - an alarm well in the past with nothing ringing has been used or missed, so it goes off;
 * - an alarm that is on without a trigger time (a damaged save) gets one.
 * Returns null when nothing needs doing.
 */
export function reconcileAlarm(data: AppData, input: ReconcileInput): ReconcileAction | null {
  const { alarm } = data;
  if (!alarm.enabled) {
    return null;
  }
  const expected = nextTriggerAt(alarm.time, new Date(input.now));
  if (alarm.triggerAt === null) {
    return { type: 'rescheduleAlarm', triggerAt: expected };
  }
  if (alarm.triggerAt > input.now) {
    const kept =
      alarm.triggerAt === expected || isOccurrenceOf(alarm.time, alarm.triggerAt, input.now);
    const triggerAt = kept ? alarm.triggerAt : expected;
    return !kept || input.launch ? { type: 'rescheduleAlarm', triggerAt } : null;
  }
  const stale = input.now - alarm.triggerAt > STALE_ALARM_MS;
  if (stale && !input.ringing && !input.sessionActive) {
    return { type: 'alarmExpired' };
  }
  return null;
}

async function runEffect(platform: AlarmPlatform, effect: PlatformEffect): Promise<void> {
  switch (effect.type) {
    case 'configure':
      return platform.configure(effect.options);
    case 'schedule':
      return platform.scheduleAlarm(effect.triggerAt, 'alarm');
    case 'cancel':
      return platform.cancelAlarm();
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
