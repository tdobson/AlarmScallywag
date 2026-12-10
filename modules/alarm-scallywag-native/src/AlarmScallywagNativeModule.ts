/**
 * @fileoverview The AlarmScallywagNative module, or null where it does not exist (web, iOS, Jest,
 * Expo Go). requireOptionalNativeModule never throws, so importing this is always safe.
 */
import { NativeModule, requireOptionalNativeModule } from 'expo';

import type {
  AlarmScallywagNativeEvents,
  AlarmScallywagNativeFunctions,
  NativeAlarmKind,
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingingState,
  NativeScheduledAlarm,
  NativeSettingsPage,
} from './AlarmScallywagNative.types';

declare class AlarmScallywagNativeModule
  extends NativeModule<AlarmScallywagNativeEvents>
  implements AlarmScallywagNativeFunctions
{
  configure(volume: number, vibrate: boolean, sound: NativeAlarmSound, timeoutMs: number): void;
  scheduleAlarm(triggerAtMs: number, kind: NativeAlarmKind): void;
  cancelAlarm(): void;
  getScheduledAlarm(): NativeScheduledAlarm | null;
  startRinging(
    volume: number,
    vibrate: boolean,
    sound: NativeAlarmSound,
    test: boolean,
    timeoutMs: number,
  ): void;
  updateRinging(playing: boolean, volume: number, vibrate: boolean): void;
  stopRinging(): void;
  getRingingState(): NativeRingingState;
  getCapabilities(): NativeCapabilities;
  requestNotificationPermission(): Promise<NativePermissionResponse>;
  openSettings(page: NativeSettingsPage): void;
}

export type { AlarmScallywagNativeModule };

export const AlarmScallywagNative: AlarmScallywagNativeModule | null =
  requireOptionalNativeModule<AlarmScallywagNativeModule>('AlarmScallywagNative');
