/**
 * @fileoverview The numeric settings of Settings and Alarm type: their names (after the labels
 * of the original's settings.cpp and alarm_*_settings.cpp), what they do, their ranges and units,
 * and how a value reads on its row. Pure.
 *
 * Ported from EvilAlarm's src/settings.cpp and src/modules/alarm_*_settings.cpp by Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import type { NumberSetting } from '@/components/ui/NumberListItem';
import { SETTING_RANGES } from '@/constants/defaults';
import type { AlarmModuleId } from '@/types/alarm.types';

/** "1 minute", "10 minutes". */
export function countText(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

const minutes = (value: number) => countText(value, 'minute');
const seconds = (value: number) => countText(value, 'second');

export const SNOOZE_TIME: NumberSetting = {
  title: 'Snooze time',
  help: 'How long Snooze quietens the alarm before it rings again.',
  fieldLabel: 'Minutes',
  range: SETTING_RANGES.snoozeTimeMin,
  format: minutes,
  icon: 'alarm-snooze',
};

export const SNOOZE_COUNT: NumberSetting = {
  title: 'Maximum number of snoozes',
  help: 'How many times one alarm can be snoozed. 0 turns snooze off.',
  fieldLabel: 'Snoozes',
  range: SETTING_RANGES.numSnoozeMax,
  format: (value) => (value === 0 ? 'Snooze off' : countText(value, 'snooze')),
  icon: 'repeat',
};

export const VOLUME: NumberSetting = {
  title: 'Alarm volume',
  help: 'How loud the alarm is at full volume.',
  fieldLabel: 'Percent',
  range: SETTING_RANGES.maxVolumePct,
  format: (value) => `${value}%`,
  icon: 'volume-high',
};

export const BLUBBELS_THRESHOLD: NumberSetting = {
  title: 'Score needed to turn off alarm',
  help: 'The alarm stops for good when a game ends with at least this many points.',
  fieldLabel: 'Points',
  range: SETTING_RANGES.blubbelsThreshold,
  format: (value) => countText(value, 'point'),
  icon: 'trophy-outline',
};

export const GAME_INACTIVITY: NumberSetting = {
  title: 'Restart alarm if not played for',
  help: 'Every move pauses the alarm. Stop playing this long and it is back at full volume.',
  fieldLabel: 'Seconds',
  range: SETTING_RANGES.inactivityTimeoutSec,
  format: seconds,
  icon: 'timer-sand',
};

export const MOVEMENT_THRESHOLD: NumberSetting = {
  title: 'Required intensity of movement',
  help: 'Accelerometer threshold in milli-g. Lower means a smaller movement counts.',
  fieldLabel: 'Milli-g',
  range: SETTING_RANGES.movementThreshold,
  format: (value) => `${value} milli-g`,
  icon: 'speedometer',
};

export const STILL_TIMEOUT: NumberSetting = {
  title: 'Restart alarm if the phone is still for',
  help: 'Moving the phone quietens the alarm. Keep it still this long and it is back.',
  fieldLabel: 'Seconds',
  range: SETTING_RANGES.inactivityTimeoutSec,
  format: seconds,
  icon: 'timer-sand',
};

/** The timeout every type shares; what happens then depends on the type. */
export function alarmTimeout(module: AlarmModuleId): NumberSetting {
  return {
    title: 'Completely shut down alarm after',
    help:
      module === 'normal'
        ? 'If it is still ringing by then, the alarm goes quiet.'
        : 'If it is still ringing by then, the alarm goes quiet and shows a Stop button.',
    fieldLabel: 'Minutes',
    range: SETTING_RANGES.alarmTimeoutMin,
    format: minutes,
    icon: 'alarm-off',
  };
}
