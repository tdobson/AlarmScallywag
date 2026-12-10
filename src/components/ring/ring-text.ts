/**
 * @fileoverview What the Ring screen says and which buttons it shows, from the session. Pure, so
 * the rules can be tested without rendering.
 *
 * Ported from EvilAlarm's src/modules/alarm*.cpp, Copyright (C) 2010-2011 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { secondsRemaining, stopAllowed } from '@/core/alarm/session';
import { remainingText } from '@/core/alarm/time';
import { canStopWithoutMotion } from '@/hooks/useAlarmSessionStore';
import type { AlarmSettings, SessionState } from '@/types/alarm.types';

/** Where the Stop button goes: Normal (and a Movement alarm with no sensor) get a big one. */
export type StopPlacement = 'none' | 'header' | 'body';

export function ringTitle(session: SessionState): string {
  switch (session.phase) {
    case 'snoozing':
      return 'Snoozing';
    case 'dismissed':
      return 'Alarm off';
    default:
      return 'Alarm';
  }
}

/** "4 min, 59 s remaining", "Snooze: 9 min, 2 s remaining", or '' once the time is up. */
export function ringRemaining(session: SessionState, settings: AlarmSettings, now: number): string {
  if (session.phase === 'dismissed' || session.phase === 'gaveUp') {
    return '';
  }
  const snoozing = session.phase === 'snoozing';
  return remainingText(secondsRemaining(session, settings, now), snoozing);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** Shown when a Normal or Blubbels alarm reaches its timeout and goes quiet. */
export function gaveUpNote(settings: AlarmSettings): string {
  return `The alarm gave up after ${plural(settings.alarmTimeoutMin, 'minute')}. Press Stop to turn it off.`;
}

export function stopPlacement(
  session: SessionState,
  settings: AlarmSettings,
  motionAvailable: boolean | null,
): StopPlacement {
  if (session.phase === 'dismissed') {
    return 'none';
  }
  const noSensor = canStopWithoutMotion(session, motionAvailable);
  if (!stopAllowed(session, settings) && !noSensor) {
    return 'none';
  }
  return session.module === 'normal' || noSensor ? 'body' : 'header';
}

/**
 * A dismissed session closes the Ring screen by itself, except a Blubbels game won on points:
 * that one waits for OK under "Congratulations!".
 */
export function closesByItself(session: SessionState): boolean {
  if (session.phase !== 'dismissed') {
    return false;
  }
  return !(session.module === 'blubbels' && session.dismissReason === 'score');
}
