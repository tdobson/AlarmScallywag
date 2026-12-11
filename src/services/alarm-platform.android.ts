/**
 * @fileoverview AlarmPlatform on Android: a thin wrapper around the WakeypopNative module
 * (modules/wakeypop-native). The native side keeps the alarm schedule, arms its earliest ring
 * with AlarmManager.setAlarmClock (and the next one each time a ring fires), rings in a
 * foreground service and takes over the lock screen, so alarms work with the app closed.
 * Without the native module (Expo Go) it falls back to in-app timers.
 */
import type { AlarmPlatform, PlatformCapabilities, RingingState } from '@/types/platform.types';

import {
  type NativeCapabilities,
  type NativeRingingState,
  WakeypopNative,
  type WakeypopNativeLike,
} from '../../modules/wakeypop-native';
import { createDefaultFallbackPlatform } from './alarm-platform-fallback';
import { NOT_RINGING, readRingSource } from './alarm-platform-shared';

function toRingingState(state: NativeRingingState): RingingState {
  if (!state.ringing) {
    return { ...NOT_RINGING };
  }
  return {
    ringing: true,
    startedAt: typeof state.startedAt === 'number' ? state.startedAt : null,
    kind: state.kind === 'snooze' ? 'snooze' : 'alarm',
    test: state.test === true,
    ...readRingSource(state.alarmId, state.module),
  };
}

function toCapabilities(native: NativeCapabilities): PlatformCapabilities {
  return {
    backgroundAlarms: native.backgroundAlarms === true,
    exactAlarms: native.exactAlarms === true,
    fullScreenIntent: native.fullScreenIntent === true,
    notifications: native.notifications === true,
  };
}

export function createAndroidAlarmPlatform(native: WakeypopNativeLike): AlarmPlatform {
  return {
    kind: 'android',
    async configure(options) {
      native.configure(options.volume, options.vibrate, options.sound, options.timeoutMs ?? 0);
    },
    async scheduleAlarms(rings) {
      native.scheduleAlarms(
        rings.map(({ alarmId, triggerAt, module, repeating, label }) => ({
          alarmId,
          triggerAt,
          module,
          repeating,
          label,
        })),
      );
    },
    async scheduleSnooze(triggerAt, source) {
      native.scheduleSnooze(triggerAt, source.alarmId ?? '', source.module ?? '');
    },
    async cancelSnooze() {
      native.cancelSnooze();
    },
    async startRinging(options) {
      const source = options.test ? undefined : options.source;
      native.startRinging(
        options.volume,
        options.vibrate,
        options.sound,
        options.test,
        options.timeoutMs ?? 0,
        source?.alarmId ?? '',
        source?.module ?? '',
      );
    },
    async updateRinging(output) {
      native.updateRinging(output.playing, output.volume, output.vibrate);
    },
    async stopRinging() {
      native.stopRinging();
    },
    async getRingingState() {
      return toRingingState(native.getRingingState());
    },
    onRing(listener) {
      const subscription = native.addListener('onRing', (event) => {
        listener({
          kind: event.kind === 'snooze' ? 'snooze' : 'alarm',
          startedAt: event.startedAt,
          ...readRingSource(event.alarmId, event.module),
        });
      });
      return () => subscription.remove();
    },
    async getCapabilities() {
      return toCapabilities(native.getCapabilities());
    },
    async requestPermissions() {
      await native.requestNotificationPermission();
      return toCapabilities(native.getCapabilities());
    },
    async openSettings(page) {
      native.openSettings(page);
    },
  };
}

let instance: AlarmPlatform | null = null;

/** The app-wide AlarmPlatform (created on first use). */
export function getAlarmPlatform(): AlarmPlatform {
  instance ??= WakeypopNative
    ? createAndroidAlarmPlatform(WakeypopNative)
    : createDefaultFallbackPlatform();
  return instance;
}
