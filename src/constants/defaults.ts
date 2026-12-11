/**
 * @fileoverview Default settings and their allowed ranges, taken from
 * legacy/maemo/src/settings.{h,cpp} and the module settings files.
 *
 * Ported from EvilAlarm's src/settings.cpp, the module settings files and src/backend.cpp, by
 * Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import type { AlarmSettings } from '@/types/alarm.types';

export const DEFAULT_SETTINGS: AlarmSettings = {
  defaultModule: 'blubbels',
  snoozeTimeMin: 10,
  numSnoozeMax: 1,
  maxVolumePct: 80,
  useVibration: false,
  alarmTimeoutMin: 5,
  inactivityTimeoutSec: 4,
  blubbelsThreshold: 500,
  games: ['blubbels', 'plop'],
  movementThreshold: 50,
  turnOffViaCharger: false,
  sound: 'classic',
};

export interface NumberRange {
  min: number;
  max: number;
  step: number;
}

/** Ranges for the numeric settings (QSpinBox ranges in the original). */
export const SETTING_RANGES = {
  snoozeTimeMin: { min: 1, max: 60, step: 1 },
  numSnoozeMax: { min: 0, max: 99, step: 1 },
  maxVolumePct: { min: 0, max: 100, step: 5 },
  alarmTimeoutMin: { min: 1, max: 600, step: 1 },
  inactivityTimeoutSec: { min: 0, max: 99, step: 1 },
  blubbelsThreshold: { min: 10, max: 9999, step: 10 },
  movementThreshold: { min: 1, max: 3000, step: 10 },
} as const satisfies Record<string, NumberRange>;

/** Backend constants from backend.cpp. */
export const BACKEND = {
  /** VOLUME_STEP = 0.1 */
  VOLUME_STEP: 0.1,
  /** Vibrator pattern, same as PatternIncomingCall: 900 ms on, 1000 ms off. */
  VIBRATOR_ON_MS: 900,
  VIBRATOR_OFF_MS: 1000,
  /** The phone keeps shaking for a moment after the vibrator stops. */
  VIBRATOR_SETTLE_MS: 200,
} as const;

/** Movement module: ACCELEROMETER_POLL_MSEC. */
export const ACCELEROMETER_POLL_MS = 200;

/** NUM_HISTORY_ITEMS: how many "Frequently used" alarms to show. */
export const NUM_HISTORY_ITEMS = 6;
