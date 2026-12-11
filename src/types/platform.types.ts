/**
 * @fileoverview The platform boundary. Everything that needs Android native code
 * or browser APIs goes through these interfaces; src/core never touches them.
 *
 * Implementations:
 *   src/services/alarm-platform.android.ts  native module modules/wakeypop-native
 *   src/services/alarm-platform.web.ts      in-tab timers, WebAudio, Notification, Wake Lock
 *   src/services/alarm-platform.ts          fallback (iOS / tests): in-app timers only
 */
import type { AlarmModuleId, AlarmSoundId } from '@/types/alarm.types';

/** 'alarm': an alarm of the list (or a test ring); 'snooze': a snoozed ring starting again. */
export type AlarmKind = 'alarm' | 'snooze';

/** Which alarm a ring belongs to. */
export interface RingSource {
  /** Alarm.id, or null for a test ring, or one whose alarm is not known (from an older build). */
  alarmId: string | null;
  /** That alarm's type when it was scheduled, or null when not known. */
  module: AlarmModuleId | null;
}

/**
 * One ring of the alarm schedule handed to the platform (buildSchedule in
 * src/core/alarm/schedule.ts): every alarm that is on, with its next ring, and for a repeating
 * alarm its rings over the next days too, so it keeps ringing if the app is not opened for a week.
 */
export interface ScheduledRing {
  alarmId: string;
  /** Epoch ms. */
  triggerAt: number;
  /** The alarm's type, so the ring knows it even if the app's data cannot be read. */
  module: AlarmModuleId;
  /**
   * When the time zone changes, a repeating alarm's ring keeps its date and wall-clock time; a
   * one-shot alarm moves to the next time the clock shows its time (as nextTriggerAt does).
   */
  repeating: boolean;
  /** The alarm's label ('' for none), so the Android notification can say which alarm rings. */
  label: string;
}

export interface RingOptions {
  /** The alarm this ring is for (a session ringing again after a missed snooze); none for tests. */
  source?: RingSource;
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

export interface RingingState extends RingSource {
  ringing: boolean;
  /** When the current ring started (epoch ms), null if not ringing. */
  startedAt: number | null;
  kind: AlarmKind | null;
  test: boolean;
}

export interface RingEvent extends RingSource {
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
  configure(options: Omit<RingOptions, 'test' | 'source'>): Promise<void>;
  /**
   * Replace every pending alarm with `rings` (any order; [] cancels them all). Each ring starts by
   * itself when it is due and emits onRing with its alarmId and module. Rings not in the future
   * are ignored, while one already due that has not started yet (a late timer) still rings. The
   * snooze is separate and not touched.
   */
  scheduleAlarms(rings: readonly ScheduledRing[]): Promise<void>;
  /** Schedule (or replace) the snooze of the ring in progress. It rings with kind 'snooze'. */
  scheduleSnooze(triggerAt: number, source: RingSource): Promise<void>;
  cancelSnooze(): Promise<void>;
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
