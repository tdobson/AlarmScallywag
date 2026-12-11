/**
 * @fileoverview Days of the week as the alarm list and the alarm editor show them: the week in the
 * order of the phone's locale, the names of the days, the summary of an alarm's repeat days
 * ("Weekdays"), and the day an alarm rings next ("Today", "Tomorrow", "Mon 14 Dec"). Repeat days
 * are new in this port: the original's alarm rang once.
 */
import type { Weekday } from '@/types/alarm.types';

/** Sunday first, as Date.getDay() counts. */
export const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export const MONDAY: Weekday = 1;

const NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const WORKING_DAYS: readonly Weekday[] = [1, 2, 3, 4, 5];
const WEEKEND: readonly Weekday[] = [0, 6];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** "Monday". */
export function weekdayName(day: Weekday): string {
  return NAMES[day];
}

/** "Mon". */
export function weekdayShortName(day: Weekday): string {
  return NAMES[day].slice(0, 3);
}

/** "M". */
export function weekdayLetter(day: Weekday): string {
  return NAMES[day].charAt(0);
}

/** The seven days, starting at `firstDay` (Monday in the UK, Sunday in the US). */
export function weekOrder(firstDay: Weekday): Weekday[] {
  return [...WEEKDAYS.slice(firstDay), ...WEEKDAYS.slice(0, firstDay)];
}

function sameDays(a: readonly Weekday[], b: readonly Weekday[]): boolean {
  return a.length === b.length && a.every((day) => b.includes(day));
}

/**
 * "Once", "Every day", "Weekdays", "Weekends", "Every Wednesday", or the short names in the order
 * of the week: "Mon, Wed, Fri".
 */
export function repeatSummary(days: readonly Weekday[], firstDay: Weekday = MONDAY): string {
  const chosen = weekOrder(firstDay).filter((day) => days.includes(day));
  const [only] = chosen;
  if (only === undefined) {
    return 'Once';
  }
  if (chosen.length === WEEKDAYS.length) {
    return 'Every day';
  }
  if (sameDays(chosen, WORKING_DAYS)) {
    return 'Weekdays';
  }
  if (sameDays(chosen, WEEKEND)) {
    return 'Weekends';
  }
  if (chosen.length === 1) {
    return `Every ${weekdayName(only)}`;
  }
  return chosen.map(weekdayShortName).join(', ');
}

/** The days with `day` switched over (added or taken away), sorted Sunday first. */
export function toggleDay(days: readonly Weekday[], day: Weekday): Weekday[] {
  return WEEKDAYS.filter((candidate) =>
    candidate === day ? !days.includes(day) : days.includes(candidate),
  );
}

/** Days since 1970 of the local calendar date, so a change of the clocks does not matter. */
function calendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}

/** The day `at` falls on, seen from `now`: "Today", "Tomorrow", or "Mon 14 Dec". */
export function ringDayText(at: number, now: number): string {
  const day = new Date(at);
  const ahead = calendarDay(day) - calendarDay(new Date(now));
  if (ahead === 0) {
    return 'Today';
  }
  if (ahead === 1) {
    return 'Tomorrow';
  }
  return `${NAMES[day.getDay()].slice(0, 3)} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
}

/**
 * The first day of the week from expo-localization's `firstWeekday`. Android and iOS count as
 * java.util.Calendar does (1 is Sunday, 7 Saturday); the web passes on Intl's week info, where 1
 * is Monday and 7 Sunday (`iso`). Monday when it is unknown.
 */
export function firstDayOfWeek(value: number | null | undefined, iso: boolean): Weekday {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 7) {
    return MONDAY;
  }
  return WEEKDAYS[iso ? value % 7 : value - 1] ?? MONDAY;
}
