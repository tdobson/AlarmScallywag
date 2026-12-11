/**
 * @fileoverview How the numeric settings read on their rows, and the shared timeout's help for
 * each alarm type.
 */
import { SETTING_RANGES } from '@/constants/defaults';
import {
  alarmTimeout,
  BLUBBELS_THRESHOLD,
  countText,
  GAME_INACTIVITY,
  MOVEMENT_THRESHOLD,
  SNOOZE_COUNT,
  SNOOZE_TIME,
  VOLUME,
} from './number-settings';

describe('countText', () => {
  it('counts in the singular for one and the plural otherwise', () => {
    expect(countText(1, 'minute')).toBe('1 minute');
    expect(countText(0, 'second')).toBe('0 seconds');
    expect(countText(10, 'minute')).toBe('10 minutes');
  });
});

describe('number settings', () => {
  it('read their values with the unit', () => {
    expect(SNOOZE_TIME.format(10)).toBe('10 minutes');
    expect(VOLUME.format(80)).toBe('80%');
    expect(BLUBBELS_THRESHOLD.format(500)).toBe('500 points');
    expect(GAME_INACTIVITY.format(1)).toBe('1 second');
    expect(MOVEMENT_THRESHOLD.format(50)).toBe('50 milli-g');
  });

  it('say that 0 snoozes turns snooze off', () => {
    expect(SNOOZE_COUNT.format(0)).toBe('Snooze off');
    expect(SNOOZE_COUNT.format(1)).toBe('1 snooze');
    expect(SNOOZE_COUNT.format(3)).toBe('3 snoozes');
  });

  it('use the ranges of the settings', () => {
    expect(SNOOZE_TIME.range).toBe(SETTING_RANGES.snoozeTimeMin);
    expect(VOLUME.range.step).toBe(5);
    expect(alarmTimeout('normal').range).toBe(SETTING_RANGES.alarmTimeoutMin);
  });

  it('say what the timeout does for each type', () => {
    expect(alarmTimeout('normal').help).toBe(
      'If it is still ringing by then, the alarm goes quiet.',
    );
    expect(alarmTimeout('blubbels').help).toMatch(/shows a Stop button/);
    expect(alarmTimeout('movement').help).toMatch(/shows a Stop button/);
  });
});
