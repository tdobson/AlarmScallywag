/**
 * @fileoverview The alarm type name and the time left on the back of the card.
 */
import { alarmWith } from '@/core/alarm/test-utils';
import { alarmTypeName, untilTextFor } from './home-text';

describe('alarmTypeName', () => {
  it('uses the module names', () => {
    expect(alarmTypeName('blubbels')).toBe('Bubble game');
    expect(alarmTypeName('normal')).toBe('Normal');
    expect(alarmTypeName('movement')).toBe('Movement');
  });
});

describe('untilTextFor', () => {
  const now = new Date(2026, 0, 5, 21, 54, 0);
  const time = { hours: 7, minutes: 30 };

  it('gives the time left while the alarm is on', () => {
    const triggerAt = new Date(2026, 0, 6, 7, 30, 0).getTime();
    expect(untilTextFor(alarmWith({ time, triggerAt }), now)).toBe('9 hours 36 minutes');
  });

  it('works out the next ring of an alarm that has no trigger yet', () => {
    expect(untilTextFor(alarmWith({ time }), now)).toBe('9 hours 36 minutes');
  });

  it('counts down to the next chosen day of a repeating alarm', () => {
    // Monday evening; the alarm only rings on Wednesdays.
    expect(untilTextFor(alarmWith({ time, repeatDays: [3] }), now)).toBe('33 hours 36 minutes');
  });

  it('gives null while the alarm is off or its one ring has passed', () => {
    const past = new Date(2026, 0, 5, 7, 30, 0).getTime();
    expect(untilTextFor(alarmWith({ time, enabled: false }), now)).toBeNull();
    expect(untilTextFor(alarmWith({ time, triggerAt: past }), now)).toBeNull();
  });
});
