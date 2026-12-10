/**
 * @fileoverview The alarm time as the setup page writes and reads it out, on 24 and 12 hour clocks.
 */
import { alarmTimeLabel, alarmTimeText, dateAt, formatAlarmTime, timeOf } from './time-format';

describe('formatAlarmTime', () => {
  it('pads the hour on a 24 hour clock', () => {
    expect(formatAlarmTime({ hours: 7, minutes: 5 }, true)).toEqual({
      time: '07:05',
      period: null,
    });
    expect(formatAlarmTime({ hours: 19, minutes: 30 }, true)).toEqual({
      time: '19:30',
      period: null,
    });
  });

  it.each([
    [0, 15, '12:15', 'AM'],
    [7, 30, '7:30', 'AM'],
    [12, 0, '12:00', 'PM'],
    [23, 59, '11:59', 'PM'],
  ])('writes %i:%i as %s %s on a 12 hour clock', (hours, minutes, time, period) => {
    expect(formatAlarmTime({ hours, minutes }, false)).toEqual({ time, period });
  });
});

describe('alarmTimeLabel', () => {
  it('says the time the way the screen shows it', () => {
    expect(alarmTimeLabel({ hours: 7, minutes: 30 }, true)).toBe(
      'Alarm time, 07:30, double tap to change',
    );
    expect(alarmTimeText({ hours: 19, minutes: 30 }, false)).toBe('7:30 PM');
  });
});

describe('dateAt and timeOf', () => {
  it('round trip a time through a Date today', () => {
    const today = new Date(2026, 11, 10, 15, 0);
    const date = dateAt({ hours: 6, minutes: 45 }, today);
    expect(date.getDate()).toBe(10);
    expect(timeOf(date)).toEqual({ hours: 6, minutes: 45 });
  });

  it('keeps a time that the clocks skip today (jest runs in Europe/London)', () => {
    // 29 March 2026: 01:00 GMT jumps to 02:00 BST, so 01:30 only exists on another day.
    const clocksGoForward = new Date(2026, 2, 29, 12, 0);
    const date = dateAt({ hours: 1, minutes: 30 }, clocksGoForward);
    expect(timeOf(date)).toEqual({ hours: 1, minutes: 30 });
  });
});
