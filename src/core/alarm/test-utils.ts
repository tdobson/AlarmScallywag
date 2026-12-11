/**
 * @fileoverview Helpers shared by the alarm core tests. Not used by the app.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import type {
  Alarm,
  AlarmModuleId,
  AlarmSettings,
  SessionEvent,
  SessionState,
} from '@/types/alarm.types';
import { reduceSession, startSession } from './session';

/** When the test alarms start ringing (epoch ms). */
export const T0 = 1_000_000;
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;

/** Freezes a value and everything inside it, so a test fails if code mutates its input. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

/** DEFAULT_SETTINGS with some fields changed, frozen. */
export function settingsWith(patch: Partial<AlarmSettings> = {}): AlarmSettings {
  return deepFreeze({ ...DEFAULT_SETTINGS, ...patch });
}

/** A frozen session that started ringing at T0. */
export function ring(module: AlarmModuleId, test = false): SessionState {
  return deepFreeze(startSession(module, T0, { test }));
}

/** Runs events in order with the given settings, freezing every state on the way. */
export function run(
  state: SessionState,
  events: SessionEvent[],
  settings: AlarmSettings = settingsWith(),
): SessionState {
  return events.reduce((s, event) => deepFreeze(reduceSession(s, event, settings)), state);
}

/** An alarm (07:00, on, once, Bubble game, id 'a1') with some fields changed, frozen. */
export function alarmWith(patch: Partial<Alarm> = {}): Alarm {
  return deepFreeze({
    id: 'a1',
    time: { hours: 7, minutes: 0 },
    enabled: true,
    repeatDays: [],
    module: 'blubbels',
    label: '',
    triggerAt: null,
    ...patch,
  });
}
