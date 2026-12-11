/**
 * @fileoverview Alarm, settings, history and alarm-session types.
 * Ported from legacy/maemo/src/{settings,mainwindow,alarmhistory}.cpp and
 * legacy/maemo/src/modules/alarm*.cpp plus backend.cpp (volume logic).
 *
 * Ported from EvilAlarm's src/settings.cpp, mainwindow.cpp, alarmhistory.cpp,
 * src/modules/alarm*.cpp and src/backend.cpp, Copyright (C) 2010-2011 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/** The three alarm "modules" of the original. 'blubbels' is the game alarm (Blubbels or Plop). */
export type AlarmModuleId = 'normal' | 'blubbels' | 'movement';

/** The games the game alarm can open. Plop is new in this port. */
export type GameId = 'blubbels' | 'plop';

/** The alarm sound: 'classic' (bundled) or 'system' (the phone's alarm tone, Android only). */
export type AlarmSoundId = 'classic' | 'system';

/**
 * All user settings. Defaults and ranges live in src/constants/defaults.ts. Every alarm has its
 * own type (Alarm.module); the settings for each type are shared by all alarms.
 */
export interface AlarmSettings {
  /** The type a new alarm starts with, and the type a test ring plays. Was `module` in data v1. */
  defaultModule: AlarmModuleId;
  /** "Snooze time", minutes, 1..60, default 10 (SNOOZE_TIME). */
  snoozeTimeMin: number;
  /** "Max. number of snoozes (0 to disable snooze)", 0..99, default 1 (NUM_SNOOZE_MAX). */
  numSnoozeMax: number;
  /** Alarm volume as a percentage of the maximum, 0..100, default 80 (MAX_VOLUME). */
  maxVolumePct: number;
  /** "Enable vibration", default false (USE_VIBRATION). */
  useVibration: boolean;
  /** "Completely shut down alarm after", minutes, 1..600, default 5 (ALARM_TIMEOUT). */
  alarmTimeoutMin: number;
  /** "Restart alarm if device not used for", seconds, 0..99, default 4 (INACTIVITY_TIMEOUT). */
  inactivityTimeoutSec: number;
  /** Game alarm: "Score needed to turn off alarm", 10..9999 step 10, default 500. Every game. */
  blubbelsThreshold: number;
  /** Game alarm: the games it picks from, one at random each time it rings. Never empty. */
  games: GameId[];
  /** Movement: accelerometer threshold in milli-g, 1..3000, default 50 (ACCELEROMETER_THRESHOLD). */
  movementThreshold: number;
  /** Movement: "Stop alarm when charger is plugged in", default false. */
  turnOffViaCharger: boolean;
  sound: AlarmSoundId;
}

/** A wall-clock alarm time. hours 0..23, minutes 0..59. */
export interface AlarmTime {
  hours: number;
  minutes: number;
}

/** A day of the week as Date.getDay() counts them: 0 is Sunday, 6 is Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * One alarm of the list, as in Samsung or Google Clock. Several can be on at once.
 * A one-shot alarm (no repeat days) switches itself off once it has rung; a repeating alarm rings
 * on each of its days and stays on. Sanitised by sanitizeAlarm in src/core/alarm/alarms.ts.
 */
export interface Alarm {
  /** Unique within the list. Never reused for another alarm while it may still be scheduled. */
  id: string;
  time: AlarmTime;
  enabled: boolean;
  /** The days it rings on, sorted, no repeats. Empty: it rings once. */
  repeatDays: Weekday[];
  /** Its alarm type: how it has to be turned off. */
  module: AlarmModuleId;
  /** A short name the user gave it, or '' for none. At most MAX_LABEL_LENGTH characters. */
  label: string;
  /**
   * One-shot alarms that are on: the epoch ms it is set to ring at (it may be just past while it
   * rings). null when off or repeating; a repeating alarm's next ring is worked out from the clock.
   */
  triggerAt: number | null;
}

/** What a new alarm needs; everything left out gets its default (on, once, the default type). */
export interface AlarmDraft {
  time: AlarmTime;
  enabled?: boolean;
  repeatDays?: readonly Weekday[];
  module?: AlarmModuleId;
  label?: string;
}

/** The fields of an alarm the user can change. */
export type AlarmPatch = Partial<
  Pick<Alarm, 'time' | 'enabled' | 'repeatDays' | 'module' | 'label'>
>;

/**
 * Alarm history, as in QSettings groups "history" and "favorites".
 * Keys are "HH:MM" (zero padded, 24 hour).
 */
export interface AlarmHistory {
  /** How many times each time was set. */
  used: Record<string, number>;
  favorites: string[];
}

/** One button in the Previous times screen ("Previous alarms" in the original). */
export interface HistoryItem {
  key: string;
  time: AlarmTime;
  used: number;
}

/* ---------- Alarm session (what happens while it rings) ---------- */

export type SessionPhase = 'ringing' | 'snoozing' | 'gaveUp' | 'dismissed';

export type DismissReason = 'stopped' | 'score' | 'timeout' | 'charger' | 'test';

export interface GameOverInfo {
  score: number;
  needed: number;
  passed: boolean;
}

export interface SessionState {
  /** The alarm type of this ring: the type of the alarm that rang, or the default for a test. */
  module: AlarmModuleId;
  /**
   * The alarm that rang (Alarm.id), so it can be switched off or rescheduled when the ring ends.
   * null for a test ring, and for a ring whose alarm is not known (one armed by an older build).
   */
  alarmId: string | null;
  /** The game this ring plays (module 'blubbels' only), picked when the ring starts. */
  game: GameId;
  /** Test alarms ("Test alarm" in the menu) can always be closed. */
  test: boolean;
  phase: SessionPhase;
  /** When the current ring started (restart() resets it after a snooze). Epoch ms. */
  startedAt: number;
  /** End of the current snooze, epoch ms, or null. */
  snoozeUntil: number | null;
  numSnooze: number;
  /** Backend volume, 0..1, as a fraction of maxVolumePct. Starts at 1. */
  volume: number;
  /** Backend alarm_playing. */
  playing: boolean;
  /**
   * When `playing` last went from false to true (epoch ms), null while not playing.
   * The vibrator pattern restarts there, which the Movement module needs to ignore its own shaking.
   */
  playingSince: number | null;
  /** Last user activity (game move or device movement). Epoch ms. */
  lastActiveAt: number;
  /** Movement module: last accelerometer sample in milli-g, null before the first. */
  lastMotion: { x: number; y: number; z: number } | null;
  /** Set by a Blubbels game over, cleared by 'ackGameOver'. */
  gameOver: GameOverInfo | null;
  dismissReason: DismissReason | null;
}

export type SessionEvent =
  | { type: 'tick'; now: number }
  | { type: 'activity'; now: number }
  | { type: 'snooze'; now: number }
  | { type: 'stop'; now: number }
  | { type: 'gameOver'; now: number; score: number }
  | { type: 'ackGameOver'; now: number }
  | { type: 'motion'; now: number; x: number; y: number; z: number }
  | { type: 'charger'; now: number; connected: boolean }
  /** The app went to the background (Home, power button): its tick and sensors stop. */
  | { type: 'background'; now: number };

/** What the sound/vibration backend should be doing right now. */
export interface AudioOutput {
  playing: boolean;
  /** Absolute volume 0..1 (session volume * maxVolumePct / 100). */
  volume: number;
  vibrate: boolean;
}
