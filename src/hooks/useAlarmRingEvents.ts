/**
 * @fileoverview Where alarm sessions come from: on launch, the stored session and the platform's
 * ringing state (restoredSession); after that, every ring the platform reports (onRing). Rings
 * are told apart by their startedAt, so a ring reported both ways starts one session. A ring that
 * replaces an unfinished session (another alarm, or a later ring of the same one) finishes it,
 * also when it rang while the app was not running.
 */
import { type RefObject, useEffect, useRef } from 'react';
import { APP_NAME } from '@/constants/brand';
import { useLatest } from '@/hooks/useLatest';
import { loadSession } from '@/services/storage';
import type { Alarm, AlarmSettings, SessionState } from '@/types/alarm.types';
import type { AlarmPlatform, RingEvent } from '@/types/platform.types';
import { restoredSession, sessionForRing } from './useAlarmSessionStore';

export interface RingEventsDeps {
  platform: AlarmPlatform;
  settingsRef: RefObject<AlarmSettings>;
  /** The alarm list, for the type of the alarm that rings. */
  alarmsRef: RefObject<readonly Alarm[]>;
  sessionRef: RefObject<SessionState | null>;
  commit(next: SessionState | null, fresh?: boolean, replaced?: SessionState | null): void;
  now(): number;
}

export function useAlarmRingEvents(deps: RingEventsDeps): void {
  const latest = useLatest(deps);
  const seen = useRef(new Set<number>());
  const { platform } = deps;

  useEffect(() => {
    const onRing = (event: RingEvent) => {
      if (seen.current.has(event.startedAt)) {
        return;
      }
      seen.current.add(event.startedAt);
      const { sessionRef, settingsRef, alarmsRef, commit } = latest.current;
      commit(
        sessionForRing(sessionRef.current, event, settingsRef.current, alarmsRef.current),
        true,
      );
    };
    return platform.onRing(onRing);
  }, [platform, latest]);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      const [stored, ringing] = await Promise.all([loadSession(), platform.getRingingState()]);
      if (cancelled) {
        return;
      }
      if (ringing.ringing && ringing.startedAt !== null) {
        seen.current.add(ringing.startedAt);
      }
      const { sessionRef, settingsRef, alarmsRef, commit, now } = latest.current;
      // A ring that arrived (or a test that started) while this was loading wins.
      if (sessionRef.current !== null) {
        return;
      }
      const next = restoredSession(stored, ringing, settingsRef.current, alarmsRef.current, now());
      // A ring that took over from the stored one while the app was not running finishes it.
      commit(next, true, stored);
    };
    restore().catch((error: unknown) => {
      console.warn(`${APP_NAME}: could not restore the alarm`, error);
    });
    return () => {
      cancelled = true;
    };
  }, [platform, latest]);
}
