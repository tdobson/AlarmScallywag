/**
 * @fileoverview AlarmPlatform on Android: a thin wrapper around the AlarmScallywagNative module
 * (modules/alarm-scallywag-native). The native side schedules with AlarmManager.setAlarmClock,
 * rings in a foreground service and takes over the lock screen, so alarms work with the app closed.
 * Without the native module (Expo Go) it falls back to in-app timers.
 */
import type { AlarmPlatform, PlatformCapabilities, RingingState } from '@/types/platform.types';

import {
  AlarmScallywagNative,
  type AlarmScallywagNativeLike,
  type NativeCapabilities,
  type NativeRingingState,
} from '../../modules/alarm-scallywag-native';
import { createDefaultFallbackPlatform } from './alarm-platform-fallback';
import { NOT_RINGING } from './alarm-platform-shared';

function toRingingState(state: NativeRingingState): RingingState {
  if (!state.ringing) {
    return { ...NOT_RINGING };
  }
  return {
    ringing: true,
    startedAt: typeof state.startedAt === 'number' ? state.startedAt : null,
    kind: state.kind === 'snooze' ? 'snooze' : 'alarm',
    test: state.test === true,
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

export function createAndroidAlarmPlatform(native: AlarmScallywagNativeLike): AlarmPlatform {
  return {
    kind: 'android',
    async configure(options) {
      native.configure(options.volume, options.vibrate, options.sound, options.timeoutMs ?? 0);
    },
    async scheduleAlarm(triggerAt, kind) {
      native.scheduleAlarm(triggerAt, kind);
    },
    async cancelAlarm() {
      native.cancelAlarm();
    },
    async startRinging(options) {
      native.startRinging(
        options.volume,
        options.vibrate,
        options.sound,
        options.test,
        options.timeoutMs ?? 0,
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
  instance ??= AlarmScallywagNative
    ? createAndroidAlarmPlatform(AlarmScallywagNative)
    : createDefaultFallbackPlatform();
  return instance;
}
