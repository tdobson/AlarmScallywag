/**
 * @fileoverview Tests for the alarm time maths (daemon.cpp), the time left until an alarm
 * (after AlarmSettings.qml updateUntilAlarm) and the other text the UI shows about time.
 *
 * Dates are built with the local Date constructor, so the ordinary tests pass in any time zone.
 * The daylight saving tests need Europe/London. Jest gives each test file its own copy of
 * process.env, so assigning TZ in here never reaches Node. They run when Jest starts in that zone
 * (TZ=Europe/London in the environment, or set at the top of jest.config.js) and skip otherwise.
 */
import {
  effectiveAlarmTime,
  formatClock,
  nextTriggerAt,
  parseTimeKey,
  remainingText,
  timeKey,
  timeLeftText,
} from './time';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function localDate(month: number, day: number, hours: number, minutes: number, seconds = 0): Date {
  return new Date(2026, month - 1, day, hours, minutes, seconds, 0);
}

/** True when local time behaves like Europe/London: GMT in winter, BST in summer. */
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

describe('nextTriggerAt', () => {
  it('rings later today when the alarm time is still ahead', () => {
    const now = localDate(1, 15, 6, 30, 45);

    expect(nextTriggerAt({ hours: 7, minutes: 5 }, now)).toBe(localDate(1, 15, 7, 5).getTime());
  });

  it('rings tomorrow when the alarm time has passed today', () => {
    const now = localDate(1, 15, 22, 24);

    expect(nextTriggerAt({ hours: 7, minutes: 0 }, now)).toBe(localDate(1, 16, 7, 0).getTime());
  });

  it('rings tomorrow when the alarm is set for the current minute', () => {
    const now = localDate(1, 15, 7, 0, 10);

    expect(nextTriggerAt({ hours: 7, minutes: 0 }, now)).toBe(localDate(1, 16, 7, 0).getTime());
  });

  it('rings today when the alarm is one minute ahead, even with seconds on the clock', () => {
    const now = localDate(1, 15, 6, 59, 59);

    expect(nextTriggerAt({ hours: 7, minutes: 0 }, now)).toBe(localDate(1, 15, 7, 0).getTime());
  });

  it('rolls over the end of a month and a year', () => {
    expect(nextTriggerAt({ hours: 6, minutes: 0 }, localDate(1, 31, 23, 0))).toBe(
      localDate(2, 1, 6, 0).getTime(),
    );
    expect(nextTriggerAt({ hours: 6, minutes: 0 }, new Date(2026, 11, 31, 23, 0))).toBe(
      new Date(2027, 0, 1, 6, 0).getTime(),
    );
  });

  it('always lands on a whole minute', () => {
    const trigger = nextTriggerAt({ hours: 23, minutes: 59 }, localDate(6, 10, 12, 34, 56));

    expect(trigger % MINUTE).toBe(0);
  });
});

describe('effectiveAlarmTime', () => {
  it('is the alarm time itself on an ordinary day', () => {
    expect(effectiveAlarmTime({ hours: 7, minutes: 30 }, localDate(6, 10, 22, 0))).toEqual({
      hours: 7,
      minutes: 30,
    });
  });
});

describeInLondon('daylight saving in Europe/London (2026)', () => {
  // Spring forward: Sunday 29 March 2026, 01:00 GMT becomes 02:00 BST.
  // Fall back: Sunday 25 October 2026, 02:00 BST becomes 01:00 GMT.

  it('moves a time skipped by spring forward one hour later', () => {
    const now = localDate(3, 28, 22, 0);
    const trigger = nextTriggerAt({ hours: 1, minutes: 30 }, now);

    expect(trigger).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(new Date(trigger).getHours()).toBe(2);
    expect(effectiveAlarmTime({ hours: 1, minutes: 30 }, now)).toEqual({ hours: 2, minutes: 30 });
    expect(timeLeftText(trigger, now.getTime())).toBe('3 hours 30 minutes');
  });

  it('keeps times either side of the spring gap as they are', () => {
    const now = localDate(3, 28, 22, 0);

    expect(nextTriggerAt({ hours: 0, minutes: 30 }, now)).toBe(Date.UTC(2026, 2, 29, 0, 30));
    expect(nextTriggerAt({ hours: 2, minutes: 30 }, now)).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(nextTriggerAt({ hours: 7, minutes: 0 }, now)).toBe(Date.UTC(2026, 2, 29, 6, 0));
  });

  it('picks the second 01:30 when the clocks go back, as daemon.cpp does', () => {
    const now = localDate(10, 24, 23, 0);
    const trigger = nextTriggerAt({ hours: 1, minutes: 30 }, now);

    expect(trigger).toBe(Date.UTC(2026, 9, 25, 1, 30));
    expect(effectiveAlarmTime({ hours: 1, minutes: 30 }, now)).toEqual({ hours: 1, minutes: 30 });
    expect(timeLeftText(trigger, now.getTime())).toBe('3 hours 30 minutes');
  });

  it('picks the second occurrence when set during the first pass of the repeated hour', () => {
    // 01:10 BST, the first time round. The alarm at 01:20 is taken to mean the second 01:20.
    const now = new Date(Date.UTC(2026, 9, 25, 0, 10));

    expect(now.getHours()).toBe(1);
    expect(nextTriggerAt({ hours: 1, minutes: 20 }, now)).toBe(Date.UTC(2026, 9, 25, 1, 20));
  });

  it('never picks a time in the past during the second pass of the repeated hour', () => {
    // 01:10 GMT, the second time round: the first 01:20 (BST) is already over.
    const now = new Date(Date.UTC(2026, 9, 25, 1, 10));

    expect(now.getHours()).toBe(1);
    expect(nextTriggerAt({ hours: 1, minutes: 20 }, now)).toBe(Date.UTC(2026, 9, 25, 1, 20));
  });

  it('leaves times outside the repeated hour alone on the autumn change', () => {
    const now = localDate(10, 24, 23, 0);

    expect(nextTriggerAt({ hours: 0, minutes: 30 }, now)).toBe(Date.UTC(2026, 9, 24, 23, 30));
    expect(nextTriggerAt({ hours: 2, minutes: 30 }, now)).toBe(Date.UTC(2026, 9, 25, 2, 30));
    expect(nextTriggerAt({ hours: 7, minutes: 0 }, now)).toBe(Date.UTC(2026, 9, 25, 7, 0));
  });

  it('counts real hours across a change, not wall clock hours', () => {
    const now = localDate(10, 24, 22, 0);
    const trigger = nextTriggerAt({ hours: 7, minutes: 0 }, now);

    expect(trigger - now.getTime()).toBe(10 * HOUR);
    expect(timeLeftText(trigger, now.getTime())).toBe('10 hours');
  });
});

describe('timeLeftText', () => {
  const DAY = 24 * HOUR;

  it('gives hours and minutes', () => {
    expect(timeLeftText(9 * HOUR + 36 * MINUTE, 0)).toBe('9 hours 36 minutes');
  });

  it('uses singular words for one of each', () => {
    expect(timeLeftText(DAY + HOUR + MINUTE, 0)).toBe('1 day 1 hour 1 minute');
  });

  it('counts whole days past 24 hours', () => {
    expect(timeLeftText(2 * DAY + 7 * HOUR + 12 * MINUTE, 0)).toBe('2 days 7 hours 12 minutes');
  });

  it('leaves out the parts that are zero', () => {
    expect(timeLeftText(36 * MINUTE, 0)).toBe('36 minutes');
    expect(timeLeftText(2 * HOUR, 0)).toBe('2 hours');
    expect(timeLeftText(DAY + 5 * MINUTE, 0)).toBe('1 day 5 minutes');
  });

  it("rounds up to the next whole minute, as Android's clock app does", () => {
    const now = 1_000_000;
    expect(timeLeftText(now + 7 * MINUTE + 58_000, now)).toBe('8 minutes');
    expect(timeLeftText(now + 59 * MINUTE + 1, now)).toBe('1 hour');
  });

  it('says less than a minute in the last minute, and never goes negative', () => {
    expect(timeLeftText(MINUTE, 0)).toBe('1 minute');
    expect(timeLeftText(59_999, 0)).toBe('less than a minute');
    expect(timeLeftText(0, 5 * MINUTE)).toBe('less than a minute');
  });
});

describe('remainingText', () => {
  it('shows minutes and seconds', () => {
    expect(remainingText(299, false)).toBe('4 min, 59 s remaining');
    expect(remainingText(120, false)).toBe('2 min, 0 s remaining');
  });

  it('shows only seconds under a minute', () => {
    expect(remainingText(59, false)).toBe('59 s remaining');
    expect(remainingText(1, false)).toBe('1 s remaining');
  });

  it('prefixes a snooze', () => {
    expect(remainingText(542, true)).toBe('Snooze: 9 min, 2 s remaining');
  });

  it('is empty at zero, apart from the snooze prefix', () => {
    expect(remainingText(0, false)).toBe('');
    expect(remainingText(0, true)).toBe('Snooze: ');
  });

  it('treats negative and fractional seconds sensibly', () => {
    expect(remainingText(-5, false)).toBe('');
    expect(remainingText(61.9, false)).toBe('1 min, 1 s remaining');
  });
});

describe('timeKey and parseTimeKey', () => {
  it('zero pads hours and minutes', () => {
    expect(timeKey({ hours: 7, minutes: 5 })).toBe('07:05');
    expect(timeKey({ hours: 23, minutes: 59 })).toBe('23:59');
    expect(timeKey({ hours: 0, minutes: 0 })).toBe('00:00');
  });

  it('parses what timeKey writes', () => {
    for (const time of [
      { hours: 0, minutes: 0 },
      { hours: 7, minutes: 5 },
      { hours: 23, minutes: 59 },
    ]) {
      expect(parseTimeKey(timeKey(time))).toEqual(time);
    }
  });

  it('returns null for malformed keys', () => {
    for (const key of [
      '',
      '7:05',
      '07:5',
      '0705',
      '07:05:00',
      'ab:cd',
      ' 07:05',
      '07:05 ',
      '-1:05',
    ]) {
      expect(parseTimeKey(key)).toBeNull();
    }
  });

  it('returns null for times out of range', () => {
    expect(parseTimeKey('24:00')).toBeNull();
    expect(parseTimeKey('12:60')).toBeNull();
    expect(parseTimeKey('99:99')).toBeNull();
  });
});

describe('formatClock', () => {
  it('shows a 24 hour clock', () => {
    expect(formatClock(localDate(6, 10, 18, 7, 42))).toBe('18:07');
    expect(formatClock(localDate(6, 10, 7, 5))).toBe('07:05');
    expect(formatClock(localDate(6, 10, 0, 0))).toBe('00:00');
  });
});
