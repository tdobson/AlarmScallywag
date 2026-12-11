/**
 * @fileoverview Whether the phone shows a 24 hour clock (Android's "Use 24-hour format", the
 * browser's locale on the web). Follows changes to the setting. Unknown counts as 24 hour, as on
 * the N900.
 */
import { useCalendars } from 'expo-localization';
import { Platform } from 'react-native';
import { browserUses24HourClock } from './browser-locale';

export function useIs24HourClock(): boolean {
  const calendars = useCalendars();
  const fromPhone = calendars[0]?.uses24hourClock ?? null;
  // expo-localization cannot tell on the web (see browser-locale.ts).
  const fromBrowser = fromPhone === null && Platform.OS === 'web' ? browserUses24HourClock() : null;
  return fromPhone ?? fromBrowser ?? true;
}
