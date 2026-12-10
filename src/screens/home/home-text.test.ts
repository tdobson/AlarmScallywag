/**
 * @fileoverview The alarm type name and the time left on the back of the card.
 */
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

  it('gives the time left while the alarm is on', () => {
    const triggerAt = new Date(2026, 0, 6, 7, 30, 0).getTime();
    expect(untilTextFor({ time: { hours: 7, minutes: 30 }, enabled: true, triggerAt }, now)).toBe(
      '9 hours 36 minutes',
    );
  });

  it('gives null while the alarm is off or not scheduled', () => {
    const time = { hours: 7, minutes: 30 };
    expect(untilTextFor({ time, enabled: false, triggerAt: null }, now)).toBeNull();
    expect(untilTextFor({ time, enabled: true, triggerAt: null }, now)).toBeNull();
  });
});
