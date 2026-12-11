/**
 * @fileoverview Keeps the platform and the app data in step: on launch and every time the app
 * comes back to the foreground it refreshes the capabilities, checks the alarms (time zone and
 * daylight saving moves, one-shot alarms used or missed while away) and hands the schedule to the
 * platform again. Going to the background writes any waiting save.
 */
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { APP_NAME } from '@/constants/brand';
import { loadSession } from '@/services/storage';
import type { SessionState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform, PlatformCapabilities, RingingState } from '@/types/platform.types';
import { isUnfinishedSession } from './alarm-schedule';
import type { AppAction } from './app-reducer';

/**
 * The alarms whose ring is in progress, for reconcileAlarms: the platform's real ring and the
 * unfinished stored session. A null id is a ring whose alarm is not known.
 */
export function activeAlarmIds(
  ringing: RingingState,
  session: SessionState | null,
  now: number,
): (string | null)[] {
  const ids: (string | null)[] = [];
  if (ringing.ringing && !ringing.test) {
    ids.push(ringing.alarmId);
  }
  if (session !== null && isUnfinishedSession(session, now)) {
    ids.push(session.alarmId);
  }
  return ids;
}

export interface PlatformSyncOptions {
  platform: AlarmPlatform;
  dataRef: RefObject<AppData | null>;
  dispatch(action: AppAction): void;
  now(): number;
  loaded: boolean;
  onBackground(): void;
}

export interface PlatformSync {
  capabilities: PlatformCapabilities | null;
  refreshCapabilities(): Promise<void>;
}

export function usePlatformSync(options: PlatformSyncOptions): PlatformSync {
  const { platform, dataRef, dispatch, now, loaded, onBackground } = options;
  const [capabilities, setCapabilities] = useState<PlatformCapabilities | null>(null);
  const mounted = useRef(true);
  const launched = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshCapabilities = useCallback(async () => {
    try {
      const next = await platform.getCapabilities();
      if (mounted.current) {
        setCapabilities(next);
      }
    } catch (error) {
      console.warn(`${APP_NAME}: could not read the alarm capabilities`, error);
    }
  }, [platform]);

  const reconcile = useCallback(async () => {
    try {
      const [ringing, session] = await Promise.all([platform.getRingingState(), loadSession()]);
      if (!mounted.current || dataRef.current === null) {
        return;
      }
      const at = now();
      dispatch({
        type: 'reconcileAlarms',
        now: at,
        activeAlarmIds: activeAlarmIds(ringing, session, at),
      });
    } catch (error) {
      console.warn(`${APP_NAME}: could not check the alarms`, error);
    }
  }, [platform, dataRef, dispatch, now]);

  useEffect(() => {
    if (!loaded || launched.current) {
      return;
    }
    launched.current = true;
    dispatch({ type: 'syncRingOptions' });
    void refreshCapabilities();
    void reconcile();
  }, [loaded, dispatch, refreshCapabilities, reconcile]);

  useEffect(() => {
    if (!loaded) {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshCapabilities();
        void reconcile();
      } else if (state === 'background' || state === 'inactive') {
        onBackground();
      }
    });
    return () => subscription.remove();
  }, [loaded, refreshCapabilities, reconcile, onBackground]);

  return { capabilities, refreshCapabilities };
}
