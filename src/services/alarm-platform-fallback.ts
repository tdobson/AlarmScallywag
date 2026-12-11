/**
 * @fileoverview The fallback AlarmPlatform for iOS, Jest, and Android builds without the native
 * module (Expo Go): alarms only go off while the app is open, and ringing is vibration only.
 */
import { Vibration } from 'react-native';

import type {
  AlarmKind,
  AlarmPlatform,
  PlatformCapabilities,
  RingingState,
  RingOptions,
  RingSource,
} from '@/types/platform.types';

import { createPollingScheduler } from './alarm-platform-scheduler';
import {
  applyVibration,
  createRingListeners,
  createVibrationLoop,
  DEFAULT_RING_OPTIONS,
  NO_SOURCE,
  NOT_RINGING,
  type VibrationLoop,
} from './alarm-platform-shared';

export interface FallbackDeps {
  now(): number;
  vibration: VibrationLoop;
}

export function createFallbackAlarmPlatform(deps: FallbackDeps): AlarmPlatform {
  const listeners = createRingListeners();
  let defaults: Omit<RingOptions, 'test'> = DEFAULT_RING_OPTIONS;
  let state: RingingState = { ...NOT_RINGING };

  const ring = (options: RingOptions, kind: AlarmKind, startedAt: number, source: RingSource) => {
    state = { ringing: true, startedAt, kind, test: options.test, ...source };
    deps.vibration.stop();
    applyVibration(deps.vibration, options.vibrate);
  };

  const scheduler = createPollingScheduler({
    now: deps.now,
    onFire(alarm) {
      const startedAt = deps.now();
      const source = { alarmId: alarm.alarmId, module: alarm.module };
      ring({ ...defaults, test: false }, alarm.kind, startedAt, source);
      listeners.emit({ kind: alarm.kind, startedAt, ...source });
    },
  });

  /** Alarms need the app open; the Android-only permissions are reported as given. */
  const capabilities: PlatformCapabilities = {
    backgroundAlarms: false,
    exactAlarms: true,
    fullScreenIntent: true,
    notifications: false,
  };

  return {
    kind: 'fallback',
    async configure(options) {
      // timeoutMs is left out: alarms here only ring with the app open, where the session's tick
      // gives up. It is the Android ring service that needs it.
      defaults = { volume: options.volume, vibrate: options.vibrate, sound: options.sound };
    },
    async scheduleAlarms(rings) {
      scheduler.setAlarms(rings);
    },
    async scheduleSnooze(triggerAt, source) {
      scheduler.setSnooze({ triggerAt, kind: 'snooze', ...source });
    },
    async cancelSnooze() {
      scheduler.setSnooze(null);
    },
    async startRinging(options) {
      ring(options, 'alarm', deps.now(), options.test ? NO_SOURCE : (options.source ?? NO_SOURCE));
    },
    async updateRinging(next) {
      if (!state.ringing) {
        return;
      }
      applyVibration(deps.vibration, next.playing && next.vibrate);
    },
    async stopRinging() {
      state = { ...NOT_RINGING };
      deps.vibration.stop();
    },
    async getRingingState() {
      return { ...state };
    },
    onRing(listener) {
      return listeners.add(listener);
    },
    async getCapabilities() {
      return { ...capabilities };
    },
    async requestPermissions() {
      return { ...capabilities };
    },
    async openSettings() {
      // Nothing to open: the fallback needs no permissions.
    },
  };
}

/** React Native's Vibration (repeats our own pattern; iOS uses its fixed buzz length). */
export function createNativeVibrationLoop(): VibrationLoop {
  return createVibrationLoop(
    (ms) => Vibration.vibrate(ms),
    () => Vibration.cancel(),
  );
}

export function createDefaultFallbackPlatform(): AlarmPlatform {
  return createFallbackAlarmPlatform({
    now: () => Date.now(),
    vibration: createNativeVibrationLoop(),
  });
}
