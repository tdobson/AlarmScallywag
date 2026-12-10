/**
 * @fileoverview While `active`, calls onBackground when the app goes to the background (Home, the
 * power button). Android pauses the JS timers and the sensors then, so the alarm session hears
 * nothing more until the app is back in front.
 *
 * The session's 'background' event turns a paused ring back up to full volume, unless the ring is
 * past its timeout: then it gives up, as its next tick would have (see onBackground in
 * src/core/alarm/session.ts). A ring that times out while the app is away is silenced by the
 * native ring service (RingService's give-up watchdog), which JS cannot wake up for.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useLatest } from '@/components/wakedo/useLatest';

export function useAlarmBackground(active: boolean, onBackground: () => void) {
  const latest = useLatest(onBackground);
  useEffect(() => {
    if (!active) {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        latest.current();
      }
    });
    return () => subscription.remove();
  }, [active, latest]);
}
