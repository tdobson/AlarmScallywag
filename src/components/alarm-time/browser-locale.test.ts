/**
 * @fileoverview The browser locale's clock and first day of the week, asked of Intl directly.
 */
import { browserFirstWeekday, browserUses24HourClock } from './browser-locale';

describe('browserUses24HourClock', () => {
  it('is false for the US and true for the UK', () => {
    expect(browserUses24HourClock('en-US')).toBe(false);
    expect(browserUses24HourClock('en-GB')).toBe(true);
  });

  it('is null for a locale Intl does not take', () => {
    expect(browserUses24HourClock('not a locale!')).toBeNull();
  });
});

describe('browserFirstWeekday', () => {
  it('is Sunday (7) in the US and Monday (1) in the UK', () => {
    expect(browserFirstWeekday('en-US')).toBe(7);
    expect(browserFirstWeekday('en-GB')).toBe(1);
  });

  it('is null for a locale Intl does not take', () => {
    expect(browserFirstWeekday('not a locale!')).toBeNull();
  });
});
