/**
 * @fileoverview What Previous times says about a time: how often it was used, and the line at the
 * top about what a tap does. Pure.
 */
import type { AlarmHistory } from '@/types/alarm.types';

/** How many times a time was switched on, from the history's counts (0 when it never was). */
export function usedCount(history: AlarmHistory, key: string): number {
  return Object.hasOwn(history.used, key) ? history.used[key] : 0;
}

/** "Used once", "Used 5 times", or nothing for a favourite that was never used. */
export function usedText(count: number): string | undefined {
  if (count <= 0) {
    return undefined;
  }
  return count === 1 ? 'Used once' : `Used ${count} times`;
}

/** The line at the top, and what a tap on a time does for screen readers. */
export function pickText(forAlarm: boolean): { help: string; hint: string } {
  return forAlarm
    ? { help: 'Tap a time to use it for this alarm.', hint: 'Sets this alarm to this time' }
    : {
        help: 'Tap a time to switch on an alarm at that time.',
        hint: 'Switches on an alarm at this time',
      };
}
