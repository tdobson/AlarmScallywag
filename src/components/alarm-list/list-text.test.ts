/**
 * @fileoverview The words of the alarm list: the header, when each alarm rings, its type, and
 * what a screen reader says.
 */
import { alarmWith } from '@/core/alarm/test-utils';
import {
  alarmCardLabel,
  alarmSwitchLabel,
  alarmTypeName,
  nextAlarmText,
  oneShotDayText,
  whenText,
} from './list-text';

// Thursday 10 December 2026, 21:54.
const NOW = new Date(2026, 11, 10, 21, 54).getTime();
const at = (day: number, hours: number, minutes = 0) =>
  new Date(2026, 11, day, hours, minutes).getTime();
const FORMAT = { uses24Hour: true, firstDay: 1 } as const;

describe('alarmTypeName', () => {
  it('uses the names of the alarm types', () => {
    expect(alarmTypeName('blubbels')).toBe('Bubble game');
    expect(alarmTypeName('normal')).toBe('Normal');
    expect(alarmTypeName('movement')).toBe('Movement');
  });
});

describe('nextAlarmText', () => {
  it('counts down to the soonest alarm and says when it rings', () => {
    const later = alarmWith({ id: 'later', time: { hours: 9, minutes: 0 }, triggerAt: at(11, 9) });
    const sooner = alarmWith({
      id: 'sooner',
      time: { hours: 7, minutes: 6 },
      triggerAt: at(11, 7, 6),
    });
    expect(nextAlarmText([later, sooner], NOW, true)).toEqual({
      title: 'Alarm in 9 hours 12 minutes',
      subtitle: 'Tomorrow, 07:06',
    });
  });

  it('counts days to a repeating alarm days away, on the 12 hour clock', () => {
    // Mondays at 19:30: the next one is Monday 14 December.
    const weekly = alarmWith({ time: { hours: 19, minutes: 30 }, repeatDays: [1] });
    expect(nextAlarmText([weekly], NOW, false)).toEqual({
      title: 'Alarm in 3 days 21 hours 36 minutes',
      subtitle: 'Mon 14 Dec, 7:30 PM',
    });
  });

  it('says so when every alarm is off, or there are none', () => {
    expect(nextAlarmText([alarmWith({ enabled: false })], NOW, true)).toEqual({
      title: 'All alarms are off',
      subtitle: null,
    });
    expect(nextAlarmText([], NOW, true)).toEqual({ title: 'No alarms', subtitle: null });
  });
});

describe('oneShotDayText', () => {
  it('gives the day of the ring that is set', () => {
    expect(
      oneShotDayText(alarmWith({ time: { hours: 23, minutes: 0 }, triggerAt: at(10, 23) }), NOW),
    ).toBe('Today');
    expect(oneShotDayText(alarmWith({ triggerAt: at(11, 7) }), NOW)).toBe('Tomorrow');
  });

  it('gives the day it would ring on for an alarm that is off', () => {
    const off = alarmWith({ enabled: false, time: { hours: 22, minutes: 30 } });
    expect(oneShotDayText(off, NOW)).toBe('Today');
    expect(oneShotDayText({ ...off, time: { hours: 21, minutes: 0 } }, NOW)).toBe('Tomorrow');
  });
});

describe('whenText', () => {
  it('sums up the repeat days, or gives the day of a one-shot alarm', () => {
    expect(whenText(alarmWith({ repeatDays: [1, 2, 3, 4, 5] }), NOW, 1)).toBe('Weekdays');
    expect(whenText(alarmWith({ triggerAt: at(11, 7) }), NOW, 1)).toBe('Tomorrow');
  });
});

describe('alarmCardLabel', () => {
  it('reads out the time, the label, the days and the type', () => {
    const alarm = alarmWith({ time: { hours: 7, minutes: 30 }, label: 'Work', repeatDays: [0, 6] });
    expect(alarmCardLabel(alarm, NOW, FORMAT)).toBe('07:30, Work, Weekends, Bubble game');
  });

  it('leaves out an empty label', () => {
    const alarm = alarmWith({ module: 'normal', triggerAt: at(11, 7) });
    expect(alarmCardLabel(alarm, NOW, { ...FORMAT, uses24Hour: false })).toBe(
      '7:00 AM, Tomorrow, Normal',
    );
  });
});

describe('alarmSwitchLabel', () => {
  it('names the alarm by its time and label', () => {
    expect(alarmSwitchLabel(alarmWith(), true)).toBe('07:00 alarm');
    expect(alarmSwitchLabel(alarmWith({ label: 'Gym' }), false)).toBe('7:00 AM alarm, Gym');
  });
});
