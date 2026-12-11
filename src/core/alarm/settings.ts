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
import { DEFAULT_SETTINGS, SETTING_RANGES } from '@/constants/defaults';
import type {
  Alarm,
  AlarmHistory,
  AlarmModuleId,
  AlarmSettings,
  AlarmSoundId,
  GameId,
} from '@/types/alarm.types';
import { APP_DATA_VERSION, type AppData } from '@/types/app.types';
import { defaultAlarms, migrateSingleAlarm, sanitizeAlarms } from './alarms';
import { asFields, type Fields, readBoolean, readChoice, readInt } from './read-fields';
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
const SCORE_RANGE = { min: 0, max: Number.MAX_SAFE_INTEGER };

type NumericSetting = keyof typeof SETTING_RANGES;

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
    // Data version 1 called it module: the type of its one alarm.
    defaultModule: readChoice(
      fields.defaultModule,
      MODULE_IDS,
      readChoice(fields.module, MODULE_IDS, DEFAULT_SETTINGS.defaultModule),
    ),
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

/**
 * The alarm list. Data version 1 had one alarm (`alarm`), whose type was the settings' module:
 * it becomes the first alarm of the list. With neither, a new install's one alarm.
 */
function readAlarms(fields: Fields, settings: AlarmSettings): Alarm[] {
  if (Array.isArray(fields.alarms)) {
    return sanitizeAlarms(fields.alarms, settings.defaultModule);
  }
  if (fields.alarm !== undefined) {
    return migrateSingleAlarm(fields.alarm, settings.defaultModule);
  }
  return defaultAlarms(settings.defaultModule);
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

/**
 * Validate a stored AppData blob (any shape, any version; version 1 is moved over). Falls back to
 * defaults. Never throws.
 */
export function sanitizeAppData(input: unknown): AppData {
  try {
    const fields = asFields(input);
    const settings = sanitizeSettings(fields.settings);
    return {
      version: APP_DATA_VERSION,
      settings,
      alarms: readAlarms(fields, settings),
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
    alarms: defaultAlarms(DEFAULT_SETTINGS.defaultModule),
    history: { used: {}, favorites: [] },
    blubbelsHighScore: 0,
    plopHighScore: 0,
  };
}
