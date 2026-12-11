/**
 * @fileoverview The clock and week of the browser's locale, for the web. expo-localization's web
 * getCalendars() reads Intl.DateTimeFormat().resolvedOptions(), which has no hour cycle (it formats
 * no hours) and no week info, so it never knows either. These ask Intl the right way. Each gives
 * null when the browser cannot tell.
 */

interface WeekInfo {
  /** 1 is Monday, 7 Sunday. */
  firstDay: number;
}

/** Intl.Locale with the week info that newer engines have (a method, or a getter before that). */
type LocaleWithWeek = Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };

/** The browser's own locale, as Intl resolves it. */
function defaultLocale(): string {
  return new Intl.DateTimeFormat().resolvedOptions().locale;
}

/** Whether times in `locale` (the browser's by default) are written with a 24 hour clock. */
export function browserUses24HourClock(locale?: string): boolean | null {
  try {
    const { hourCycle } = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
    if (hourCycle === undefined) {
      return null;
    }
    return hourCycle === 'h23' || hourCycle === 'h24';
  } catch {
    return null;
  }
}

/** The first day of the week in `locale` (the browser's by default): 1 is Monday, 7 Sunday. */
export function browserFirstWeekday(locale?: string): number | null {
  if (typeof Intl.Locale !== 'function') {
    return null;
  }
  try {
    const intlLocale = new Intl.Locale(locale ?? defaultLocale()) as LocaleWithWeek;
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    return info?.firstDay ?? null;
  } catch {
    return null;
  }
}
