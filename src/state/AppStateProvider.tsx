/**
 * @fileoverview The app state: persisted data (settings, the alarms, history, best scores) and
 * the alarm orchestration around it. Renders a plain background until the data has loaded.
 *
 * The data logic lives in app-reducer.ts and the scheduling decisions in alarm-schedule.ts; this
 * file wires them to React, storage and the AlarmPlatform. It never navigates and never handles a
 * ring: AlarmSessionProvider owns the live session and calls actions.alarmFinished().
 */
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useMemo,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { APP_NAME } from '@/constants/brand';
import { WAKEDO_COLORS } from '@/constants/theme';
import { makeAlarmId } from '@/core/alarm/alarms';
import { getAlarmPlatform } from '@/services/alarm-platform';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform, PlatformSettingsPage } from '@/types/platform.types';
import type { AppActions, AppStateValue } from '@/types/state.types';
import { type AppAction, isNewBestScore } from './app-reducer';
import { useAppStore } from './useAppStore';
import { usePlatformSync } from './usePlatformSync';

/** Bursts of changes (typing a time) are written once, this long after the first. */
export const SAVE_DELAY_MS = 400;

const AppStateContext = createContext<AppStateValue | null>(null);

interface AppStateProviderProps {
  children: ReactNode;
  /** Tests pass a fake; the app uses getAlarmPlatform(). */
  platform?: AlarmPlatform;
  /** Clock (epoch ms), for tests. */
  now?: () => number;
  saveDelayMs?: number;
}

/** A new alarm id that no alarm in `data` has. */
function freshAlarmId(data: AppData | null, now: number): string {
  const taken = new Set(data?.alarms.map((alarm) => alarm.id));
  let id = makeAlarmId(now, Math.random());
  while (taken.has(id)) {
    id = makeAlarmId(now, Math.random());
  }
  return id;
}

function useActions(
  dispatch: (action: AppAction) => void,
  dataRef: RefObject<AppData | null>,
  now: () => number,
): AppActions {
  return useMemo<AppActions>(
    () => ({
      addAlarm: (draft) => {
        const at = now();
        const id = freshAlarmId(dataRef.current, at);
        dispatch({ type: 'addAlarm', id, draft, now: at });
        return id;
      },
      updateAlarm: (id, patch) => dispatch({ type: 'updateAlarm', id, patch, now: now() }),
      setAlarmEnabled: (id, enabled) =>
        dispatch({ type: 'setAlarmEnabled', id, enabled, now: now() }),
      deleteAlarm: (id) => dispatch({ type: 'deleteAlarm', id, now: now() }),
      setAlarmFromHistory: (id, time) =>
        dispatch({ type: 'setAlarmFromHistory', id, time, now: now() }),
      updateSettings: (patch) => dispatch({ type: 'updateSettings', patch }),
      addFavorite: (time) => dispatch({ type: 'addFavorite', time }),
      removeHistoryItem: (list, key) => dispatch({ type: 'removeHistoryItem', list, key }),
      clearHistory: () => dispatch({ type: 'clearHistory' }),
      recordBlubbelsScore: (score) => {
        const data = dataRef.current;
        const best = data !== null && isNewBestScore(data.blubbelsHighScore, score);
        dispatch({ type: 'recordBlubbelsScore', score });
        return best;
      },
      recordPlopScore: (score) => {
        const data = dataRef.current;
        const best = data !== null && isNewBestScore(data.plopHighScore, score);
        dispatch({ type: 'recordPlopScore', score });
        return best;
      },
      alarmFinished: (alarmId) => dispatch({ type: 'alarmFinished', alarmId, now: now() }),
    }),
    [dispatch, dataRef, now],
  );
}

export function AppStateProvider({
  children,
  platform: injected,
  now = Date.now,
  saveDelayMs = SAVE_DELAY_MS,
}: AppStateProviderProps) {
  const platform = useMemo(() => injected ?? getAlarmPlatform(), [injected]);
  const { data, dataRef, dispatch, flush } = useAppStore(platform, saveDelayMs);
  const onBackground = useCallback(() => {
    void flush();
  }, [flush]);
  const { capabilities, refreshCapabilities } = usePlatformSync({
    platform,
    dataRef,
    dispatch,
    now,
    loaded: data !== null,
    onBackground,
  });
  const actions = useActions(dispatch, dataRef, now);

  const requestPermissions = useCallback(async () => {
    try {
      await platform.requestPermissions();
    } catch (error) {
      console.warn(`${APP_NAME}: could not request permissions`, error);
    }
    await refreshCapabilities();
  }, [platform, refreshCapabilities]);

  const openPlatformSettings = useCallback(
    async (page: PlatformSettingsPage) => {
      try {
        await platform.openSettings(page);
      } catch (error) {
        console.warn(`${APP_NAME}: could not open the settings`, error);
      }
      await refreshCapabilities();
    },
    [platform, refreshCapabilities],
  );

  const value = useMemo<AppStateValue | null>(
    () =>
      data === null
        ? null
        : {
            data,
            actions,
            platform,
            capabilities,
            refreshCapabilities,
            requestPermissions,
            openPlatformSettings,
          },
    [
      data,
      actions,
      platform,
      capabilities,
      refreshCapabilities,
      requestPermissions,
      openPlatformSettings,
    ],
  );

  if (value === null) {
    return <View style={styles.loading} testID="app-state-loading" />;
  }
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (value === null) {
    throw new Error('useAppState must be used inside <AppStateProvider>');
  }
  return value;
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: WAKEDO_COLORS.background },
});
