/**
 * @fileoverview Local Expo module: exact alarms, the foreground ringing service, the full-screen
 * alarm notification and re-arming after reboot. Android only; WakeypopNative is null
 * elsewhere.
 */
export type {
  NativeAlarmKind,
  NativeAlarmModule,
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingEvent,
  NativeRingingState,
  NativeScheduledRing,
  NativeSettingsPage,
  WakeypopNativeEvents,
  WakeypopNativeFunctions,
  WakeypopNativeLike,
} from './src/WakeypopNative.types';
export {
  WakeypopNative,
  type WakeypopNativeModule,
} from './src/WakeypopNativeModule';
