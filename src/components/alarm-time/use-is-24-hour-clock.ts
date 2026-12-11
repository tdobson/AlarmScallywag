/**
 * @fileoverview Whether the phone shows a 24 hour clock (Android's "Use 24-hour format", the
 * browser's locale on the web). Follows changes to the setting. Unknown counts as 24 hour, as on
 * the N900.
 */
import { useCalendars } from 'expo-localization';

export function useIs24HourClock(): boolean {
  const calendars = useCalendars();
  return calendars[0]?.uses24hourClock ?? true;
}
