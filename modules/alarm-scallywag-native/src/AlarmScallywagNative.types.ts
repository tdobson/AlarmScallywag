/**
 * @fileoverview Types of the AlarmScallywagNative module (Kotlin in ../android). Self-contained so
 * the module does not depend on the app; src/services/alarm-platform.android.ts maps them onto
 * src/types/platform.types.ts. Times are epoch milliseconds.
 */

export type NativeAlarmKind = 'alarm' | 'snooze';

/** 'scallywag' is the bundled sound, 'system' the phone's default alarm tone. */
export type NativeAlarmSound = 'scallywag' | 'system';

export type NativeSettingsPage = 'exactAlarm' | 'fullScreenIntent' | 'notifications' | 'app';

export interface NativeScheduledAlarm {
  triggerAt: number;
  kind: NativeAlarmKind;
}

export interface NativeRingingState {
  ringing: boolean;
  startedAt: number | null;
  kind: NativeAlarmKind | null;
  test: boolean;
}

export interface NativeRingEvent {
  kind: NativeAlarmKind;
  startedAt: number;
}

export interface NativeCapabilities {
  backgroundAlarms: boolean;
  exactAlarms: boolean;
  fullScreenIntent: boolean;
  notifications: boolean;
}

/** The usual Expo permission response. */
export interface NativePermissionResponse {
  status: 'granted' | 'denied' | 'undetermined';
  granted: boolean;
  canAskAgain: boolean;
  expires: 'never' | number;
}

export type AlarmScallywagNativeEvents = {
  /** A scheduled alarm or snooze started ringing (not sent for test rings started from JS). */
  onRing: (event: NativeRingEvent) => void;
};

/** The module's functions (everything except the event emitter part). */
export interface AlarmScallywagNativeFunctions {
  /**
   * Remember how scheduled alarms ring. volume is absolute, 0..1. timeoutMs: the ring gives up
   * (sound and vibration pause, the notification says so) this long after it starts; 0 never.
   */
  configure(volume: number, vibrate: boolean, sound: NativeAlarmSound, timeoutMs: number): void;
  /** Schedule (or replace) the single pending alarm. */
  scheduleAlarm(triggerAtMs: number, kind: NativeAlarmKind): void;
  cancelAlarm(): void;
  getScheduledAlarm(): NativeScheduledAlarm | null;
  /** Rings now. Does not send onRing. timeoutMs as for configure (test rings never give up). */
  startRinging(
    volume: number,
    vibrate: boolean,
    sound: NativeAlarmSound,
    test: boolean,
    timeoutMs: number,
  ): void;
  updateRinging(playing: boolean, volume: number, vibrate: boolean): void;
  /** Ends the ring for good and gives the lock screen back. */
  stopRinging(): void;
  getRingingState(): NativeRingingState;
  getCapabilities(): NativeCapabilities;
  /** Android 13+ shows the system prompt; older versions just report the state. */
  requestNotificationPermission(): Promise<NativePermissionResponse>;
  openSettings(page: NativeSettingsPage): void;
}

/** Just enough of the module for src/services/alarm-platform.android.ts (and its test fakes). */
export interface AlarmScallywagNativeLike extends AlarmScallywagNativeFunctions {
  addListener(eventName: 'onRing', listener: (event: NativeRingEvent) => void): { remove(): void };
}
