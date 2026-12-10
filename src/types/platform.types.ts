/**
 * @fileoverview The platform boundary. Everything that needs Android native code
 * or browser APIs goes through these interfaces; src/core never touches them.
 *
 * Implementations:
 *   src/services/alarm-platform.android.ts  native module modules/alarm-scallywag-native
 *   src/services/alarm-platform.web.ts      in-tab timers, WebAudio, Notification, Wake Lock
 *   src/services/alarm-platform.ts          fallback (iOS / tests): in-app timers only
 */
import type { AlarmSoundId } from '@/types/alarm.types';

export type AlarmKind = 'alarm' | 'snooze';

export interface RingOptions {
  /** Absolute volume 0..1. */
  volume: number;
  vibrate: boolean;
  sound: AlarmSoundId;
  /** Test alarm: no lock-screen takeover, may be closed. */
  test: boolean;
  /**
   * How long after it starts a ring gives up (alarmTimeoutMin), in ms. Android hands it to the
   * native ring service, which silences a ring the JS session cannot reach (the app is in the
   * background, so its timers are paused). The web and fallback platforms ignore it: they ring
   * with the app open, where the session's tick gives up. Missing or 0: no native give-up.
   */
  timeoutMs?: number;
}

export interface RingingState {
  ringing: boolean;
  /** When the current ring started (epoch ms), null if not ringing. */
  startedAt: number | null;
  kind: AlarmKind | null;
  test: boolean;
}

export interface RingEvent {
  kind: AlarmKind;
  startedAt: number;
}

export interface PlatformCapabilities {
  /** Alarms still go off with the app closed / phone locked. */
  backgroundAlarms: boolean;
  /** Android 12+: exact alarms allowed. */
  exactAlarms: boolean;
  /** Android 14+: allowed to show the full-screen alarm over the lock screen. */
  fullScreenIntent: boolean;
  /** Notification permission granted (Android 13+ / web). */
  notifications: boolean;
}

export type PlatformSettingsPage = 'exactAlarm' | 'fullScreenIntent' | 'notifications' | 'app';

export interface AlarmPlatform {
  readonly kind: 'android' | 'web' | 'fallback';
  /**
   * Remember how to ring when a scheduled alarm fires (sound, volume, vibration). Android
   * persists this natively because the JS app may not be running when the alarm goes off.
   */
  configure(options: Omit<RingOptions, 'test'>): Promise<void>;
  /** Schedule (or replace) the single pending alarm. */
  scheduleAlarm(triggerAt: number, kind: AlarmKind): Promise<void>;
  cancelAlarm(): Promise<void>;
  /**
   * Start ringing now (test alarm). Scheduled alarms and snoozes start ringing by themselves
   * when they fire (the platform does it, using the configure() options) and then emit onRing.
   */
  startRinging(options: RingOptions): Promise<void>;
  /** Update a ring in progress: pause/resume sound, change volume, vibration on/off. */
  updateRinging(output: { playing: boolean; volume: number; vibrate: boolean }): Promise<void>;
  /** Final dismissal: silence everything and drop the ongoing notification. */
  stopRinging(): Promise<void>;
  getRingingState(): Promise<RingingState>;
  /** Fires when a scheduled alarm or snooze goes off while the JS app is alive. Returns unsubscribe. */
  onRing(listener: (event: RingEvent) => void): () => void;
  getCapabilities(): Promise<PlatformCapabilities>;
  /** Ask for whatever runtime permissions alarms need (notifications etc). */
  requestPermissions(): Promise<PlatformCapabilities>;
  openSettings(page: PlatformSettingsPage): Promise<void>;
}

/** Accelerometer source for the Movement module. Values in milli-g. */
export interface MotionSource {
  isAvailable(): Promise<boolean>;
  subscribe(intervalMs: number, listener: (x: number, y: number, z: number) => void): () => void;
}

/** Charger state for "Stop alarm when charger is plugged in". */
export interface PowerSource {
  isAvailable(): Promise<boolean>;
  subscribe(listener: (charging: boolean) => void): () => void;
}
