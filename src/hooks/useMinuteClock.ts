/**
 * @fileoverview The current time for text that counts in minutes ("Alarm in 7 hours 12
 * minutes"): updated just after every minute starts, and at once when the app comes back to the
 * foreground, since timers do not run in the background.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const MS_PER_MINUTE = 60_000;
/** A little after the minute turns, so a timer that fires early still lands in the new minute. */
const TICK_LAG_MS = 50;

/** Milliseconds from `date` to just after the start of the next minute. */
export function msToNextMinute(date: Date): number {
  return MS_PER_MINUTE - (date.getSeconds() * 1000 + date.getMilliseconds()) + TICK_LAG_MS;
}

export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      clearTimeout(timer);
      const date = new Date();
      setNow(date);
      timer = setTimeout(tick, msToNextMinute(date));
    };
    timer = setTimeout(tick, msToNextMinute(new Date()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        tick();
      }
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return now;
}
