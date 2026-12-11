/**
 * @fileoverview Keeps the platform and the app data in step: on launch and every time the app
 * comes back to the foreground it refreshes the capabilities and reconciles the alarm (time zone
 * and daylight saving moves, a one-shot alarm used or missed while away). Going to the background
 * writes any waiting save.
 */
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { APP_NAME } from '@/constants/brand';
import { loadSession } from '@/services/storage';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform, PlatformCapabilities } from '@/types/platform.types';
import { isUnfinishedSession, reconcileAlarm } from './alarm-schedule';
import type { AppAction } from './app-reducer';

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

  const reconcile = useCallback(
    async (launch: boolean) => {
      try {
        const [ringing, session] = await Promise.all([platform.getRingingState(), loadSession()]);
        const data = dataRef.current;
        if (!mounted.current || data === null) {
          return;
        }
        const at = now();
        const action = reconcileAlarm(data, {
          now: at,
          ringing: ringing.ringing,
          sessionActive: isUnfinishedSession(session, at),
          launch,
        });
        if (action !== null) {
          dispatch(action);
        }
      } catch (error) {
        console.warn(`${APP_NAME}: could not check the alarm`, error);
      }
    },
    [platform, dataRef, dispatch, now],
  );

  useEffect(() => {
    if (!loaded || launched.current) {
      return;
    }
    launched.current = true;
    dispatch({ type: 'syncRingOptions' });
    void refreshCapabilities();
    void reconcile(true);
  }, [loaded, dispatch, refreshCapabilities, reconcile]);

  useEffect(() => {
    if (!loaded) {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshCapabilities();
        void reconcile(false);
      } else if (state === 'background' || state === 'inactive') {
        onBackground();
      }
    });
    return () => subscription.remove();
  }, [loaded, refreshCapabilities, reconcile, onBackground]);

  return { capabilities, refreshCapabilities };
}
