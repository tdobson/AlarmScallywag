/**
 * @fileoverview The one-line wording of each problem in the strip above the alarm list. The full
 * sentence (AlarmBlocker.message) is what a screen reader says; this is what fits on a phone.
 */
import { APP_NAME } from '@/constants/brand';
import type { AlarmPlatform } from '@/types/platform.types';
import type { AlarmBlocker } from '../permissions';

type PlatformKind = AlarmPlatform['kind'];

const SHORT_TEXT: Record<Exclude<AlarmBlocker['id'], 'keepOpen'>, string> = {
  notifications: 'Notifications are off',
  exactAlarms: 'Exact alarms are off, it may ring late',
  fullScreenIntent: 'Full-screen alarms are off',
};

/** About 40 characters at most, so it stays on one line on a 360 px wide phone. */
export function shortBlockerText(id: AlarmBlocker['id'], kind: PlatformKind): string {
  if (id === 'keepOpen') {
    return kind === 'web'
      ? 'Keep this tab open so the alarm can ring'
      : `Keep ${APP_NAME} open so it can ring`;
  }
  return SHORT_TEXT[id];
}

/** Hints are advice with nothing to fix: they can be put away for the rest of the session. */
export function isDismissible(blocker: AlarmBlocker): boolean {
  return blocker.fix === null;
}
