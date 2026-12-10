/**
 * @fileoverview While `active`, calls onBackground when the app goes to the background (Home, the
 * power button). Android pauses the JS timers and the sensors then, so the alarm session hears
 * nothing more until the app is back in front.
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
