/**
 * @fileoverview Days of the week for the alarm list and the editor: the order of the week, the
 * names, the repeat summary, toggling a day, and the day an alarm rings next.
 */
import type { Weekday } from '@/types/alarm.types';
import {
  firstDayOfWeek,
  repeatSummary,
  ringDayText,
  toggleDay,
  weekdayLetter,
  weekdayName,
  weekdayShortName,
  weekOrder,
} from './days';

const MONDAY: Weekday = 1;
const SUNDAY: Weekday = 0;

describe('weekOrder', () => {
  it('starts on Monday in the UK', () => {
    expect(weekOrder(MONDAY)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('starts on Sunday where the week does', () => {
    expect(weekOrder(SUNDAY)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('starts on Saturday too', () => {
    expect(weekOrder(6)).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });
});

describe('day names', () => {
  it('has a full name, a short name and a letter for each day', () => {
    expect(weekdayName(0)).toBe('Sunday');
    expect(weekdayName(3)).toBe('Wednesday');
    expect(weekdayShortName(4)).toBe('Thu');
    expect(weekOrder(MONDAY).map(weekdayLetter).join(' ')).toBe('M T W T F S S');
  });
});

describe('repeatSummary', () => {
  it.each<[Weekday[], string]>([
    [[], 'Once'],
    [[0, 1, 2, 3, 4, 5, 6], 'Every day'],
    [[1, 2, 3, 4, 5], 'Weekdays'],
    [[0, 6], 'Weekends'],
    [[3], 'Every Wednesday'],
    [[1, 3, 5], 'Mon, Wed, Fri'],
    [[0, 1, 2, 3, 4, 5], 'Mon, Tue, Wed, Thu, Fri, Sun'],
  ])('sums up %j as "%s"', (days, summary) => {
    expect(repeatSummary(days, MONDAY)).toBe(summary);
  });

  it('lists the days in the order of the week', () => {
    expect(repeatSummary([0, 2], MONDAY)).toBe('Tue, Sun');
    expect(repeatSummary([0, 2], SUNDAY)).toBe('Sun, Tue');
  });

  it('ignores the order and repeats of what it is given', () => {
    expect(repeatSummary([5, 4, 3, 2, 1, 1], MONDAY)).toBe('Weekdays');
  });
});

describe('toggleDay', () => {
  it('adds a day, keeping the days sorted', () => {
    expect(toggleDay([1, 5], 3)).toEqual([1, 3, 5]);
  });

  it('takes a chosen day away', () => {
    expect(toggleDay([1, 3, 5], 3)).toEqual([1, 5]);
  });

  it('can take the last day away (the alarm then rings once)', () => {
    expect(toggleDay([2], 2)).toEqual([]);
  });
});

describe('ringDayText', () => {
  // Thursday 10 December 2026, 21:54 in London.
  const now = new Date(2026, 11, 10, 21, 54).getTime();

  it('says Today and Tomorrow', () => {
    expect(ringDayText(new Date(2026, 11, 10, 23, 0).getTime(), now)).toBe('Today');
    expect(ringDayText(new Date(2026, 11, 11, 7, 0).getTime(), now)).toBe('Tomorrow');
  });

  it('gives the day and date further on', () => {
    expect(ringDayText(new Date(2026, 11, 14, 7, 0).getTime(), now)).toBe('Mon 14 Dec');
    expect(ringDayText(new Date(2027, 0, 1, 7, 0).getTime(), now)).toBe('Fri 1 Jan');
  });

  it('counts calendar days across a change of the clocks', () => {
    // The clocks go forward on Sunday 28 March 2027: Saturday 23:30 to Sunday 07:00 is tomorrow.
    const saturday = new Date(2027, 2, 27, 23, 30).getTime();
    expect(ringDayText(new Date(2027, 2, 28, 7, 0).getTime(), saturday)).toBe('Tomorrow');
  });
});

describe('firstDayOfWeek', () => {
  it('reads Android and iOS numbering, where 1 is Sunday', () => {
    expect(firstDayOfWeek(1, false)).toBe(0);
    expect(firstDayOfWeek(2, false)).toBe(1);
    expect(firstDayOfWeek(7, false)).toBe(6);
  });

  it("reads the browser's numbering, where 1 is Monday and 7 is Sunday", () => {
    expect(firstDayOfWeek(1, true)).toBe(1);
    expect(firstDayOfWeek(7, true)).toBe(0);
    expect(firstDayOfWeek(6, true)).toBe(6);
  });

  it('starts on Monday when the phone does not say or says nonsense', () => {
    expect(firstDayOfWeek(null, false)).toBe(1);
    expect(firstDayOfWeek(undefined, true)).toBe(1);
    expect(firstDayOfWeek(0, false)).toBe(1);
    expect(firstDayOfWeek(8, true)).toBe(1);
    expect(firstDayOfWeek(2.5, false)).toBe(1);
  });
});
