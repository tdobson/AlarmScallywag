/**
 * @fileoverview The EvilAlarmNative module, or null where it does not exist (web, iOS, Jest, Expo
 * Go). requireOptionalNativeModule never throws, so importing this is always safe.
 */
import { NativeModule, requireOptionalNativeModule } from 'expo';

import type {
  EvilAlarmNativeEvents,
  EvilAlarmNativeFunctions,
  NativeAlarmKind,
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingingState,
  NativeScheduledAlarm,
  NativeSettingsPage,
} from './EvilAlarmNative.types';

declare class EvilAlarmNativeModule
  extends NativeModule<EvilAlarmNativeEvents>
  implements EvilAlarmNativeFunctions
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

export type { EvilAlarmNativeModule };

export const EvilAlarmNative: EvilAlarmNativeModule | null =
  requireOptionalNativeModule<EvilAlarmNativeModule>('EvilAlarmNative');
