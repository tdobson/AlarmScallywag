/**
 * @fileoverview The alarm types, settings validation and the persisted-data sanitiser.
 * Whatever comes out of storage goes through sanitizeAppData: numbers are rounded and
 * clamped into SETTING_RANGES, anything missing or of the wrong type gets its default,
 * and nothing ever throws.
 *
 * Ported from EvilAlarm's README.rst and src/settings.cpp by Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { DEFAULT_SETTINGS, type NumberRange, SETTING_RANGES } from '@/constants/defaults';
import type {
  AlarmHistory,
  AlarmModuleId,
  AlarmSettings,
  AlarmSoundId,
  AlarmState,
  AlarmTime,
  GameId,
} from '@/types/alarm.types';
import { APP_DATA_VERSION, type AppData } from '@/types/app.types';
import { parseTimeKey, timeKey } from './time';

export interface ModuleInfo {
  id: AlarmModuleId;
  name: string;
  description: string;
}

/** Names and descriptions, from legacy/maemo/README.rst. */
export const MODULES: readonly ModuleInfo[] = [
  {
    id: 'normal',
    name: 'Normal',
    description: 'A well-behaved alarm with a Stop button to turn it off.',
  },
  {
    id: 'blubbels',
    name: 'Bubble game',
    description:
      'Blubbels or Plop, picked at random each time: every move pauses the alarm for a moment, ' +
      'and only a high enough score turns it off.',
  },
  {
    id: 'movement',
    name: 'Movement',
    description:
      'Moving the phone quietens the alarm for a short while, and it stops by itself after a ' +
      'set time or, if you allow it, when you plug in the charger.',
  },
];

export interface GameInfo {
  id: GameId;
  name: string;
  description: string;
}

/** The games the game alarm picks from. */
export const GAMES: readonly GameInfo[] = [
  {
    id: 'blubbels',
    name: 'Blubbels',
    description: 'Tap a group of two or more to pop it. Bigger groups score far more.',
  },
  {
    id: 'plop',
    name: 'Plop',
    description: 'Drop each bubble on its own colour. Four together pop.',
  },
];

const MODULE_IDS: readonly AlarmModuleId[] = MODULES.map((m) => m.id);
export const GAME_IDS: readonly GameId[] = GAMES.map((g) => g.id);
const SOUND_IDS: readonly AlarmSoundId[] = ['classic', 'system'];
/** Ids the bundled sound had in earlier builds of this port. */
const LEGACY_SOUND_IDS: readonly string[] = ['evil', 'scallywag'];
const DEFAULT_ALARM_TIME: AlarmTime = { hours: 7, minutes: 0 };
const HOURS_RANGE = { min: 0, max: 23 };
const MINUTES_RANGE = { min: 0, max: 59 };
const SCORE_RANGE = { min: 0, max: Number.MAX_SAFE_INTEGER };

type Fields = Record<string, unknown>;
type NumericSetting = keyof typeof SETTING_RANGES;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFields(value: unknown): Fields {
  return isFields(value) ? value : {};
}

/** A finite number rounded and clamped into the range, else the fallback. */
function readInt(
  value: unknown,
  range: Pick<NumberRange, 'min' | 'max'>,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readChoice<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.find((choice) => choice === value) ?? fallback;
}

function readSetting(fields: Fields, key: NumericSetting): number {
  return readInt(fields[key], SETTING_RANGES[key], DEFAULT_SETTINGS[key]);
}

/** A stored sound id, with the bundled sound's older ids read as 'classic'. */
export function sanitizeSound(value: unknown): AlarmSoundId {
  return LEGACY_SOUND_IDS.some((id) => id === value)
    ? 'classic'
    : readChoice(value, SOUND_IDS, DEFAULT_SETTINGS.sound);
}

/** The chosen games in the usual order, without repeats; all of them when none is valid. */
function readGames(value: unknown): GameId[] {
  const chosen = Array.isArray(value) ? GAME_IDS.filter((id) => value.includes(id)) : [];
  return chosen.length > 0 ? chosen : [...DEFAULT_SETTINGS.games];
}

function buildSettings(input: unknown): AlarmSettings {
  const fields = asFields(input);
  return {
    module: readChoice(fields.module, MODULE_IDS, DEFAULT_SETTINGS.module),
    snoozeTimeMin: readSetting(fields, 'snoozeTimeMin'),
    numSnoozeMax: readSetting(fields, 'numSnoozeMax'),
    maxVolumePct: readSetting(fields, 'maxVolumePct'),
    useVibration: readBoolean(fields.useVibration, DEFAULT_SETTINGS.useVibration),
    alarmTimeoutMin: readSetting(fields, 'alarmTimeoutMin'),
    inactivityTimeoutSec: readSetting(fields, 'inactivityTimeoutSec'),
    blubbelsThreshold: readSetting(fields, 'blubbelsThreshold'),
    games: readGames(fields.games),
    movementThreshold: readSetting(fields, 'movementThreshold'),
    turnOffViaCharger: readBoolean(fields.turnOffViaCharger, DEFAULT_SETTINGS.turnOffViaCharger),
    sound: sanitizeSound(fields.sound),
  };
}

function sanitizeAlarmTime(input: unknown): AlarmTime {
  const fields = asFields(input);
  return {
    hours: readInt(fields.hours, HOURS_RANGE, DEFAULT_ALARM_TIME.hours),
    minutes: readInt(fields.minutes, MINUTES_RANGE, DEFAULT_ALARM_TIME.minutes),
  };
}

/** A trigger time only makes sense while the alarm is on. */
function sanitizeAlarm(input: unknown): AlarmState {
  const fields = asFields(input);
  const enabled = readBoolean(fields.enabled, false);
  const trigger = fields.triggerAt;
  const validTrigger = typeof trigger === 'number' && Number.isFinite(trigger) && trigger >= 0;
  return {
    time: sanitizeAlarmTime(fields.time),
    enabled,
    triggerAt: enabled && validTrigger ? Math.round(trigger) : null,
  };
}

function sanitizeUsed(input: unknown): Record<string, number> {
  const used: Record<string, number> = {};
  for (const [key, count] of Object.entries(asFields(input))) {
    const time = parseTimeKey(key);
    const rounded = readInt(count, SCORE_RANGE, 0);
    if (time !== null && rounded > 0) {
      used[timeKey(time)] = rounded;
    }
  }
  return used;
}

function sanitizeFavorites(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const keys = input.filter(
    (key): key is string => typeof key === 'string' && parseTimeKey(key) !== null,
  );
  return [...new Set(keys)];
}

function sanitizeHistory(input: unknown): AlarmHistory {
  const fields = asFields(input);
  return { used: sanitizeUsed(fields.used), favorites: sanitizeFavorites(fields.favorites) };
}

/** Fill missing fields with defaults and clamp numbers into SETTING_RANGES. Never throws. */
export function sanitizeSettings(input: unknown): AlarmSettings {
  try {
    return buildSettings(input);
  } catch {
    return { ...DEFAULT_SETTINGS, games: [...DEFAULT_SETTINGS.games] };
  }
}

/** Validate a stored AppData blob (any shape, any version). Falls back to defaults. Never throws. */
export function sanitizeAppData(input: unknown): AppData {
  try {
    const fields = asFields(input);
    return {
      version: APP_DATA_VERSION,
      settings: sanitizeSettings(fields.settings),
      alarm: sanitizeAlarm(fields.alarm),
      history: sanitizeHistory(fields.history),
      blubbelsHighScore: readInt(fields.blubbelsHighScore, SCORE_RANGE, 0),
      plopHighScore: readInt(fields.plopHighScore, SCORE_RANGE, 0),
    };
  } catch {
    return defaultAppData();
  }
}

export function defaultAppData(): AppData {
  return {
    version: APP_DATA_VERSION,
    settings: { ...DEFAULT_SETTINGS, games: [...DEFAULT_SETTINGS.games] },
    alarm: { time: { ...DEFAULT_ALARM_TIME }, enabled: false, triggerAt: null },
    history: { used: {}, favorites: [] },
    blubbelsHighScore: 0,
    plopHighScore: 0,
  };
}
