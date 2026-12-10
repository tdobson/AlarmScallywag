/**
 * @fileoverview Local Expo module: exact alarms, the foreground ringing service, the full-screen
 * alarm notification and re-arming after reboot. Android only; EvilAlarmNative is null elsewhere.
 */
export type {
  EvilAlarmNativeEvents,
  EvilAlarmNativeFunctions,
  EvilAlarmNativeLike,
  NativeAlarmKind,
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingEvent,
  NativeRingingState,
  NativeScheduledAlarm,
  NativeSettingsPage,
} from './src/EvilAlarmNative.types';
export { EvilAlarmNative, type EvilAlarmNativeModule } from './src/EvilAlarmNativeModule';
