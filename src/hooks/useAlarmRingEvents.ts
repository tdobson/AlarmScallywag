/**
 * @fileoverview Where alarm sessions come from: on launch, the stored session and the platform's
 * ringing state (restoredSession); after that, every ring the platform reports (onRing). Rings
 * are told apart by their startedAt, so a ring reported both ways starts one session.
 */
import { type RefObject, useEffect, useRef } from 'react';
import { useLatest } from '@/components/wakedo/useLatest';
import { loadSession } from '@/services/storage';
import type { AlarmSettings, SessionState } from '@/types/alarm.types';
import type { AlarmPlatform, RingEvent } from '@/types/platform.types';
import { restoredSession, sessionForRing } from './useAlarmSessionStore';

export interface RingEventsDeps {
  platform: AlarmPlatform;
  settingsRef: RefObject<AlarmSettings>;
  sessionRef: RefObject<SessionState | null>;
  commit(next: SessionState | null, fresh?: boolean): void;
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
      const { sessionRef, settingsRef, commit } = latest.current;
      const next = sessionForRing(sessionRef.current, event, settingsRef.current);
      if (next !== null) {
        commit(next, true);
      }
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
      const { sessionRef, settingsRef, commit, now } = latest.current;
      // A ring that arrived (or a test that started) while this was loading wins.
      if (sessionRef.current !== null) {
        return;
      }
      commit(restoredSession(stored, ringing, settingsRef.current, now()), true);
    };
    restore().catch((error: unknown) => {
      console.warn('EvilAlarm: could not restore the alarm', error);
    });
    return () => {
      cancelled = true;
    };
  }, [platform, latest]);
}
