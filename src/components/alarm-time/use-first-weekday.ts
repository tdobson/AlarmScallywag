/**
 * @fileoverview The first day of the week in the phone's locale (Monday in the UK, Sunday in the
 * US), for the order of the repeat days. On the web it comes from the browser's locale. Monday
 * when neither says.
 */
import { useCalendars } from 'expo-localization';
import { Platform } from 'react-native';
import { firstDayOfWeek } from '@/core/alarm/days';
import type { Weekday } from '@/types/alarm.types';
import { browserFirstWeekday } from './browser-locale';

export function useFirstWeekday(): Weekday {
  const calendars = useCalendars();
  const web = Platform.OS === 'web';
  const fromPhone = calendars[0]?.firstWeekday ?? null;
  // expo-localization cannot tell on the web (see browser-locale.ts).
  const value = fromPhone === null && web ? browserFirstWeekday() : fromPhone;
  return firstDayOfWeek(value, web);
}
