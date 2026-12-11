/**
 * @fileoverview Helpers for the alarm reducer tests: a fixed clock, frozen app data, a reduce that
 * runs several actions, and the schedule an effect list hands to the platform. Not used by the app.
 */
import { alarmWith, deepFreeze } from '@/core/alarm/test-utils';
import type { Alarm, AlarmHistory } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type { ScheduledRing } from '@/types/platform.types';
import { type AlarmAction, reduceAlarms } from './alarm-reducer';
import { appDataWithAlarms } from './test-utils';

/** Tuesday 10 March 2026, 06:00 London time (no daylight saving change nearby). */
export const NOW = new Date(2026, 2, 10, 6, 0).getTime();
export const MINUTE = 60_000;
export const SEVEN = { hours: 7, minutes: 0 };
export const EIGHT_THIRTY = { hours: 8, minutes: 30 };
export const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
export const AT_EIGHT_THIRTY = new Date(2026, 2, 10, 8, 30).getTime();
export const RING_DEFAULTS = {
  volume: 0.8,
  vibrate: false,
  sound: 'classic',
  timeoutMs: 5 * MINUTE,
};

export function data(alarms: Alarm[], used: Record<string, number> = {}): AppData {
  const history: AlarmHistory = { used, favorites: [] };
  return deepFreeze(appDataWithAlarms(alarms, { history }));
}

export function reduce(start: AppData, ...actions: AlarmAction[]) {
  let state = start;
  let effects: ReturnType<typeof reduceAlarms>['effects'] = [];
  for (const action of actions) {
    const result = reduceAlarms(state, action);
    state = deepFreeze(result.data);
    effects = [...effects, ...result.effects];
  }
  return { data: state, effects };
}

/** The rings handed to the platform by the last schedule effect. */
export function scheduled(
  effects: ReturnType<typeof reduceAlarms>['effects'],
): ScheduledRing[] | null {
  const last = [...effects].reverse().find((effect) => effect.type === 'schedule');
  return last?.type === 'schedule' ? last.rings : null;
}

/** Alarm a1 at 07:00, switched off. */
export const off = (patch: Partial<Alarm> = {}) => alarmWith({ enabled: false, ...patch });
/** Alarm a1 at 07:00, on, ringing today at 07:00. */
export const on = (patch: Partial<Alarm> = {}) => alarmWith({ triggerAt: AT_SEVEN, ...patch });
