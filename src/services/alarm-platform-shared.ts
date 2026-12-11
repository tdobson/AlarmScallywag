/**
 * @fileoverview Pieces shared by the alarm platform adapters: the onRing listener set, the
 * "not ringing" state, reading which alarm a ring belongs to, the repeating vibration and the
 * time limits for missed alarms. The same limits are used by the Android native code
 * (AlarmContract.kt).
 */
import { BACKEND, DEFAULT_SETTINGS } from '@/constants/defaults';
import type { AlarmModuleId } from '@/types/alarm.types';
import type {
  AlarmKind,
  RingEvent,
  RingingState,
  RingOptions,
  RingSource,
} from '@/types/platform.types';

/** A pending alarm missed (phone off, laptop asleep, tab closed) by less than this still rings. */
export const MISSED_GRACE_MS = 15 * 60 * 1000;

/** An unfinished ring older than this is forgotten instead of being resumed. */
export const MAX_RESUME_AGE_MS = 12 * 60 * 60 * 1000;

/** How alarms ring until configure() is called (the default settings). */
export const DEFAULT_RING_OPTIONS: Readonly<Omit<RingOptions, 'test'>> = Object.freeze({
  volume: DEFAULT_SETTINGS.maxVolumePct / 100,
  vibrate: DEFAULT_SETTINGS.useVibration,
  sound: DEFAULT_SETTINGS.sound,
});

export const NOT_RINGING: Readonly<RingingState> = Object.freeze({
  ringing: false,
  startedAt: null,
  kind: null,
  test: false,
  alarmId: null,
  module: null,
});

/** A ring that belongs to no alarm: a test, or one whose alarm is not known. */
export const NO_SOURCE: Readonly<RingSource> = Object.freeze({ alarmId: null, module: null });

const MODULE_IDS: readonly AlarmModuleId[] = ['normal', 'blubbels', 'movement'];

export function isAlarmKind(value: unknown): value is AlarmKind {
  return value === 'alarm' || value === 'snooze';
}

/**
 * Which alarm a ring belongs to, from loose values (storage, the native module): an alarm id is
 * non-empty text, a type one of the alarm types; anything else reads as not known (null).
 */
export function readRingSource(alarmId: unknown, module: unknown): RingSource {
  return {
    alarmId: typeof alarmId === 'string' && alarmId !== '' ? alarmId : null,
    module: MODULE_IDS.find((id) => id === module) ?? null,
  };
}

export interface RingListeners {
  /** Returns the unsubscribe function. */
  add(listener: (event: RingEvent) => void): () => void;
  emit(event: RingEvent): void;
}

export function createRingListeners(): RingListeners {
  const listeners = new Set<(event: RingEvent) => void>();
  return {
    add(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(event) {
      for (const listener of [...listeners]) {
        listener(event);
      }
    },
  };
}

/** The 900 ms on / 1000 ms off pattern of backend.cpp, repeated until stopped. */
export interface VibrationLoop {
  readonly active: boolean;
  /** Starts the pattern from the top: the first buzz comes at once. */
  start(): void;
  stop(): void;
}

/**
 * Builds a VibrationLoop on anything that can buzz for a number of milliseconds
 * (navigator.vibrate, React Native's Vibration).
 */
export function createVibrationLoop(buzz: (ms: number) => void, cancel: () => void): VibrationLoop {
  let timer: ReturnType<typeof setInterval> | null = null;
  const period = BACKEND.VIBRATOR_ON_MS + BACKEND.VIBRATOR_OFF_MS;
  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
  return {
    get active() {
      return timer !== null;
    },
    start() {
      stopTimer();
      buzz(BACKEND.VIBRATOR_ON_MS);
      timer = setInterval(() => buzz(BACKEND.VIBRATOR_ON_MS), period);
    },
    stop() {
      if (timer === null) {
        return;
      }
      stopTimer();
      cancel();
    },
  };
}

/**
 * Like the native RingOutput: the pattern restarts from the top only when vibration turns on, so
 * repeated updates with the same output do not reset it (the Movement module relies on that).
 */
export function applyVibration(loop: VibrationLoop | null, shouldVibrate: boolean): void {
  if (!loop) {
    return;
  }
  if (shouldVibrate && !loop.active) {
    loop.start();
  } else if (!shouldVibrate) {
    loop.stop();
  }
}
