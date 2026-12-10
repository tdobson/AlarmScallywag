/**
 * @fileoverview The once-a-second updateScreen() of the alarm dialogs: while `active`, calls
 * onTick every second (and once at the start) with the time.
 */
import { useEffect } from 'react';
import { useLatest } from '@/components/wakedo/useLatest';

export const TICK_MS = 1000;

export function useAlarmTicker(active: boolean, now: () => number, onTick: (now: number) => void) {
  const latest = useLatest({ now, onTick });
  useEffect(() => {
    if (!active) {
      return;
    }
    const tick = () => latest.current.onTick(latest.current.now());
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [active, latest]);
}
