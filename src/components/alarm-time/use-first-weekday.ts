/**
 * @fileoverview The first day of the week in the phone's locale (Monday in the UK, Sunday in the
 * US), for the order of the repeat days. Monday when the phone does not say.
 */
import { useCalendars } from 'expo-localization';
import { Platform } from 'react-native';
import { firstDayOfWeek } from '@/core/alarm/days';
import type { Weekday } from '@/types/alarm.types';

export function useFirstWeekday(): Weekday {
  const calendars = useCalendars();
  return firstDayOfWeek(calendars[0]?.firstWeekday, Platform.OS === 'web');
}
