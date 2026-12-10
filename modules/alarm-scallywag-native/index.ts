/**
 * @fileoverview Local Expo module: exact alarms, the foreground ringing service, the full-screen
 * alarm notification and re-arming after reboot. Android only; AlarmScallywagNative is null
 * elsewhere.
 */
export type {
  AlarmScallywagNativeEvents,
  AlarmScallywagNativeFunctions,
  AlarmScallywagNativeLike,
  NativeAlarmKind,
  NativeAlarmSound,
  NativeCapabilities,
  NativePermissionResponse,
  NativeRingEvent,
  NativeRingingState,
  NativeScheduledAlarm,
  NativeSettingsPage,
} from './src/AlarmScallywagNative.types';
export {
  AlarmScallywagNative,
  type AlarmScallywagNativeModule,
} from './src/AlarmScallywagNativeModule';
