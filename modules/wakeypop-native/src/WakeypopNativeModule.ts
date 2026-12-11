/**
 * @fileoverview The WakeypopNative module, or null where it does not exist (web, iOS, Jest,
 * Expo Go). requireOptionalNativeModule never throws, so importing this is always safe.
 */
import { NativeModule, requireOptionalNativeModule } from 'expo';

import type {
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingingState,
  NativeScheduledRing,
  NativeSettingsPage,
  WakeypopNativeEvents,
  WakeypopNativeFunctions,
} from './WakeypopNative.types';

declare class WakeypopNativeModule
  extends NativeModule<WakeypopNativeEvents>
  implements WakeypopNativeFunctions
{
  configure(volume: number, vibrate: boolean, sound: NativeAlarmSound, timeoutMs: number): void;
  scheduleAlarms(rings: NativeScheduledRing[]): void;
  scheduleSnooze(triggerAtMs: number, alarmId: string, module: string): void;
  cancelSnooze(): void;
  startRinging(
    volume: number,
    vibrate: boolean,
    sound: NativeAlarmSound,
    test: boolean,
    timeoutMs: number,
    alarmId: string,
    module: string,
  ): void;
  updateRinging(playing: boolean, volume: number, vibrate: boolean): void;
  stopRinging(): void;
  getRingingState(): NativeRingingState;
  getCapabilities(): NativeCapabilities;
  requestNotificationPermission(): Promise<NativePermissionResponse>;
  openSettings(page: NativeSettingsPage): void;
}

export type { WakeypopNativeModule };

export const WakeypopNative: WakeypopNativeModule | null =
  requireOptionalNativeModule<WakeypopNativeModule>('WakeypopNative');
