/**
 * @fileoverview Types of the WakeypopNative module (Kotlin in ../android). Self-contained so
 * the module does not depend on the app; src/services/alarm-platform.android.ts maps them onto
 * src/types/platform.types.ts. Times are epoch milliseconds.
 */

export type NativeAlarmKind = 'alarm' | 'snooze';

/** 'classic' is the bundled sound, 'system' the phone's default alarm tone. */
export type NativeAlarmSound = 'classic' | 'system';

export type NativeSettingsPage = 'exactAlarm' | 'fullScreenIntent' | 'notifications' | 'app';

/** The alarm types, as the app names them ('blubbels' is the bubble game). */
export type NativeAlarmModule = 'normal' | 'blubbels' | 'movement';

/** One ring of the alarm schedule. */
export interface NativeScheduledRing {
  /** The app's id for the alarm, handed back with the ring. */
  alarmId: string;
  triggerAt: number;
  module: NativeAlarmModule;
  /** A time zone change keeps a repeating ring's date and time; a one-shot moves to the next. */
  repeating: boolean;
  /** The alarm's label for the notification, '' for none. */
  label: string;
}

/** alarmId and module are null for a test ring and for one whose alarm is not known. */
export interface NativeRingingState {
  ringing: boolean;
  startedAt: number | null;
  kind: NativeAlarmKind | null;
  test: boolean;
  alarmId: string | null;
  module: string | null;
}

export interface NativeRingEvent {
  kind: NativeAlarmKind;
  startedAt: number;
  alarmId: string | null;
  module: string | null;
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

export type WakeypopNativeEvents = {
  /** A scheduled alarm or snooze started ringing (not sent for test rings started from JS). */
  onRing: (event: NativeRingEvent) => void;
};

/** The module's functions (everything except the event emitter part). */
export interface WakeypopNativeFunctions {
  /**
   * Remember how scheduled alarms ring. volume is absolute, 0..1. timeoutMs: the ring gives up
   * (sound and vibration pause, the notification says so) this long after it starts; 0 never.
   */
  configure(volume: number, vibrate: boolean, sound: NativeAlarmSound, timeoutMs: number): void;
  /**
   * Replace the alarm schedule ([] clears it). Rings not in the future are dropped; one already
   * due that has not fired yet is kept. The earliest is armed with setAlarmClock, and each one
   * that fires arms the next. The snooze is not touched.
   */
  scheduleAlarms(rings: NativeScheduledRing[]): void;
  /** Schedule (or replace) the snooze of the ring in progress. '' for an unknown id or module. */
  scheduleSnooze(triggerAtMs: number, alarmId: string, module: string): void;
  cancelSnooze(): void;
  /**
   * Rings now. Does not send onRing. timeoutMs as for configure (test rings never give up).
   * alarmId and module: the alarm it rings for, '' for none (a test).
   */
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
  /** Ends the ring for good and gives the lock screen back. */
  stopRinging(): void;
  getRingingState(): NativeRingingState;
  getCapabilities(): NativeCapabilities;
  /** Android 13+ shows the system prompt; older versions just report the state. */
  requestNotificationPermission(): Promise<NativePermissionResponse>;
  openSettings(page: NativeSettingsPage): void;
}

/** Just enough of the module for src/services/alarm-platform.android.ts (and its test fakes). */
export interface WakeypopNativeLike extends WakeypopNativeFunctions {
  addListener(eventName: 'onRing', listener: (event: NativeRingEvent) => void): { remove(): void };
}
