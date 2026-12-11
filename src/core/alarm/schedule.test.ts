/**
 * @fileoverview Tests for when alarms ring: the next ring of one alarm (once or on repeat days),
 * the soonest ring of all of them, and the schedule handed to the platform.
 *
 * Dates are built with the local Date constructor. The daylight saving tests need Europe/London
 * (jest.config.js sets it) and skip in any other zone, as in time.test.ts.
 */
import type { Weekday } from '@/types/alarm.types';
import {
  buildSchedule,
  isRepeating,
  nextTrigger,
  SCHEDULE_DAYS,
  upcomingRing,
  upcomingTrigger,
} from './schedule';
import { alarmWith } from './test-utils';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SUN: Weekday = 0;
const MON: Weekday = 1;
const TUE: Weekday = 2;
const WED: Weekday = 3;
const THU: Weekday = 4;
const FRI: Weekday = 5;
const SAT: Weekday = 6;
const WEEKDAYS: Weekday[] = [MON, TUE, WED, THU, FRI];
const EVERY_DAY: Weekday[] = [SUN, MON, TUE, WED, THU, FRI, SAT];

/** Local time on a day of 2026 (month 1..12). */
function at(month: number, day: number, hours: number, minutes = 0, seconds = 0): number {
  return new Date(2026, month - 1, day, hours, minutes, seconds).getTime();
}

function inLondon(): boolean {
  const winter = new Date(Date.UTC(2026, 0, 15, 12)).getTimezoneOffset();
  const summer = new Date(Date.UTC(2026, 6, 15, 12)).getTimezoneOffset();
  return (
    Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/London' &&
    winter === 0 &&
    summer === -60
  );
}

const describeInLondon = inLondon() ? describe : describe.skip;

describe('isRepeating', () => {
  it('is false without repeat days and true with any', () => {
    expect(isRepeating(alarmWith())).toBe(false);
    expect(isRepeating(alarmWith({ repeatDays: [SAT] }))).toBe(true);
  });
});

describe('nextTrigger', () => {
  // Monday 9 March 2026 is a Monday; Friday 13 March a Friday.

  it('rings a one-shot alarm today while its time is ahead, else tomorrow', () => {
    const alarm = alarmWith({ time: { hours: 7, minutes: 0 } });

    expect(nextTrigger(alarm, at(3, 9, 6, 30))).toBe(at(3, 9, 7));
    expect(nextTrigger(alarm, at(3, 9, 7, 0, 30))).toBe(at(3, 10, 7));
  });

  it('rings a repeating alarm today when today is one of its days and the time is ahead', () => {
    const alarm = alarmWith({ repeatDays: WEEKDAYS });

    expect(nextTrigger(alarm, at(3, 9, 6, 59, 59))).toBe(at(3, 9, 7));
  });

  it('skips the days it does not ring on', () => {
    const alarm = alarmWith({ repeatDays: WEEKDAYS });

    // Friday evening: the next weekday is Monday.
    expect(nextTrigger(alarm, at(3, 13, 22))).toBe(at(3, 16, 7));
  });

  it('waits a week when its only day is today and the time has passed', () => {
    const alarm = alarmWith({ repeatDays: [MON] });

    expect(nextTrigger(alarm, at(3, 9, 8))).toBe(at(3, 16, 7));
  });

  it('does not ring again in the minute it is set for', () => {
    const alarm = alarmWith({ repeatDays: [MON, TUE] });

    expect(nextTrigger(alarm, at(3, 9, 7, 0, 10))).toBe(at(3, 10, 7));
  });

  it('rolls over the end of a month and a year', () => {
    // Saturday 31 January 2026, then Thursday 31 December 2026.
    expect(nextTrigger(alarmWith({ repeatDays: [MON] }), at(1, 31, 12))).toBe(at(2, 2, 7));
    expect(nextTrigger(alarmWith({ repeatDays: [FRI] }), at(12, 31, 12))).toBe(
      new Date(2027, 0, 1, 7, 0).getTime(),
    );
  });

  it('ignores whether the alarm is on and any stored trigger', () => {
    const alarm = alarmWith({ enabled: false, triggerAt: at(3, 20, 7) });

    expect(nextTrigger(alarm, at(3, 9, 6))).toBe(at(3, 9, 7));
  });
});

describe('upcomingTrigger', () => {
  const now = at(3, 9, 6);

  it('is null for an alarm that is off', () => {
    expect(upcomingTrigger(alarmWith({ enabled: false, repeatDays: WEEKDAYS }), now)).toBeNull();
  });

  it('is the stored trigger of a one-shot alarm that is still to ring', () => {
    expect(upcomingTrigger(alarmWith({ triggerAt: at(3, 9, 7) }), now)).toBe(at(3, 9, 7));
  });

  it('is null for a one-shot alarm whose time has come (it rings, or was missed)', () => {
    expect(upcomingTrigger(alarmWith({ triggerAt: at(3, 9, 5, 59) }), now)).toBeNull();
    expect(upcomingTrigger(alarmWith({ triggerAt: now }), now)).toBeNull();
  });

  it('works out the next time of a one-shot alarm that has lost its trigger', () => {
    expect(upcomingTrigger(alarmWith({ triggerAt: null }), now)).toBe(at(3, 9, 7));
  });

  it('is the next of its days for a repeating alarm', () => {
    expect(upcomingTrigger(alarmWith({ repeatDays: [WED] }), now)).toBe(at(3, 11, 7));
  });
});

describe('upcomingRing', () => {
  const now = at(3, 9, 6);

  it('is null when no alarm is on', () => {
    expect(upcomingRing([], now)).toBeNull();
    expect(upcomingRing([alarmWith({ enabled: false })], now)).toBeNull();
  });

  it('is the soonest ring of all the alarms that are on, with its alarm', () => {
    const later = alarmWith({ id: 'later', triggerAt: at(3, 9, 9) });
    const sooner = alarmWith({ id: 'sooner', time: { hours: 6, minutes: 30 }, repeatDays: [MON] });
    const off = alarmWith({ id: 'off', enabled: false, time: { hours: 6, minutes: 5 } });

    expect(upcomingRing([later, off, sooner], now)).toEqual({
      alarm: sooner,
      triggerAt: at(3, 9, 6, 30),
    });
  });

  it('leaves out a one-shot alarm that is ringing', () => {
    const ringing = alarmWith({ id: 'ringing', triggerAt: at(3, 9, 5, 58) });
    const next = alarmWith({ id: 'next', triggerAt: at(3, 9, 8) });

    expect(upcomingRing([ringing, next], now)?.alarm.id).toBe('next');
  });

  it('gives a tie to the alarm that comes first in the list', () => {
    const first = alarmWith({ id: 'first', triggerAt: at(3, 9, 7) });
    const second = alarmWith({ id: 'second', repeatDays: [MON] });

    expect(upcomingRing([first, second], now)?.alarm.id).toBe('first');
  });
});

describe('buildSchedule', () => {
  it('has nothing for alarms that are off', () => {
    const off = alarmWith({ enabled: false, repeatDays: EVERY_DAY });

    expect(buildSchedule([off], at(3, 9, 6))).toEqual([]);
  });

  it('has the stored ring of a one-shot alarm', () => {
    const alarm = alarmWith({ id: 'once', module: 'normal', triggerAt: at(3, 9, 7) });

    expect(buildSchedule([alarm], at(3, 9, 6))).toEqual([
      { alarmId: 'once', triggerAt: at(3, 9, 7), module: 'normal', repeating: false, label: '' },
    ]);
  });

  it('leaves out a one-shot alarm whose time has come', () => {
    const alarm = alarmWith({ triggerAt: at(3, 9, 7) });

    expect(buildSchedule([alarm], at(3, 9, 7))).toEqual([]);
  });

  it(`has ${SCHEDULE_DAYS} days of rings for a daily alarm, whatever the time of day`, () => {
    const daily = alarmWith({ id: 'daily', repeatDays: EVERY_DAY, module: 'movement' });

    for (const now of [at(3, 9, 6), at(3, 9, 8)]) {
      const rings = buildSchedule([daily], now);

      expect(rings).toHaveLength(SCHEDULE_DAYS);
      expect(rings.every((ring) => ring.alarmId === 'daily' && ring.repeating)).toBe(true);
      expect(rings.every((ring) => ring.module === 'movement')).toBe(true);
      expect(rings.every((ring) => ring.triggerAt > now && ring.triggerAt <= now + 8 * DAY)).toBe(
        true,
      );
    }
  });

  it('has only the chosen days, in order', () => {
    const alarm = alarmWith({ repeatDays: WEEKDAYS });
    const triggers = buildSchedule([alarm], at(3, 9, 6)).map((ring) => ring.triggerAt);

    // Monday to Friday, then the next Monday (7 days and an hour ahead).
    expect(triggers).toEqual([
      at(3, 9, 7),
      at(3, 10, 7),
      at(3, 11, 7),
      at(3, 12, 7),
      at(3, 13, 7),
      at(3, 16, 7),
    ]);
  });

  it('merges every alarm into one list sorted by time', () => {
    const once = alarmWith({ id: 'once', triggerAt: at(3, 10, 6, 30) });
    const tuesdays = alarmWith({ id: 'tue', repeatDays: [TUE], module: 'normal' });
    const rings = buildSchedule([tuesdays, once], at(3, 9, 22));

    expect(rings.map((ring) => [ring.alarmId, ring.triggerAt])).toEqual([
      ['once', at(3, 10, 6, 30)],
      ['tue', at(3, 10, 7)],
      ['tue', at(3, 17, 7)],
    ]);
  });

  it('can look a different number of days ahead', () => {
    const daily = alarmWith({ repeatDays: EVERY_DAY });

    expect(buildSchedule([daily], at(3, 9, 6), 2)).toHaveLength(2);
  });
});

describeInLondon('daylight saving in Europe/London (2026)', () => {
  // Spring forward: Sunday 29 March 2026, 01:00 GMT becomes 02:00 BST.
  // Fall back: Sunday 25 October 2026, 02:00 BST becomes 01:00 GMT.

  it('moves a Sunday time skipped by spring forward one hour later', () => {
    const alarm = alarmWith({ time: { hours: 1, minutes: 30 }, repeatDays: [SUN] });

    expect(nextTrigger(alarm, at(3, 28, 22))).toBe(Date.UTC(2026, 2, 29, 1, 30));
  });

  it('picks the second 01:30 on the Sunday the clocks go back', () => {
    const alarm = alarmWith({ time: { hours: 1, minutes: 30 }, repeatDays: [SUN] });

    expect(nextTrigger(alarm, at(10, 24, 23))).toBe(Date.UTC(2026, 9, 25, 1, 30));
  });

  it('keeps a daily alarm on the same wall-clock time across both changes', () => {
    const daily = alarmWith({ repeatDays: EVERY_DAY });

    for (const now of [at(3, 26, 12), at(10, 22, 12)]) {
      const hours = buildSchedule([daily], now).map((ring) => new Date(ring.triggerAt).getHours());

      expect(hours).toEqual(Array(SCHEDULE_DAYS).fill(7));
    }
  });

  it("keeps the day's ring when asked during the first pass of the repeated hour", () => {
    const daily = alarmWith({ time: { hours: 1, minutes: 30 }, repeatDays: EVERY_DAY });
    const firstPass = Date.UTC(2026, 9, 25, 0, 45); // 01:45 BST, before the clocks go back

    expect(nextTrigger(daily, firstPass)).toBe(Date.UTC(2026, 9, 25, 1, 30));
    expect(buildSchedule([daily], firstPass)[0].triggerAt).toBe(Date.UTC(2026, 9, 25, 1, 30));
  });

  it("keeps the day's moved ring when asked inside the skipped hour's place", () => {
    const daily = alarmWith({ time: { hours: 1, minutes: 30 }, repeatDays: EVERY_DAY });
    const afterJump = Date.UTC(2026, 2, 29, 1, 10); // 02:10 BST, the ring is at 02:30 BST

    expect(nextTrigger(daily, afterJump)).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(buildSchedule([daily], afterJump)[0].triggerAt).toBe(Date.UTC(2026, 2, 29, 1, 30));
  });

  it('counts real hours to a repeating ring across a change', () => {
    const alarm = alarmWith({ repeatDays: [SUN] });
    const now = at(10, 24, 22);

    expect(nextTrigger(alarm, now) - now).toBe(10 * HOUR);
  });
});
