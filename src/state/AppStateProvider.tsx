/**
 * @fileoverview STUB, replaced by the state track: persisted app data and alarm orchestration.
 */
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { defaultAppData } from '@/core/alarm/settings';
import { getAlarmPlatform } from '@/services/alarm-platform';
import type { AppStateValue } from '@/types/state.types';

const AppStateContext = createContext<AppStateValue | null>(null);

interface AppStateProviderProps {
  children: ReactNode;
}

export function AppStateProvider({ children }: AppStateProviderProps) {
  const value = useMemo<AppStateValue>(() => {
    const noop = () => undefined;
    return {
      data: defaultAppData(),
      actions: {
        setAlarmTime: noop,
        setAlarmEnabled: noop,
        setAlarmFromHistory: noop,
        updateSettings: noop,
        addFavorite: noop,
        removeHistoryItem: noop,
        clearHistory: noop,
        recordBlubbelsScore: () => false,
        alarmFinished: noop,
      },
      platform: getAlarmPlatform(),
      capabilities: null,
      refreshCapabilities: async () => undefined,
      requestPermissions: async () => undefined,
      openPlatformSettings: async () => undefined,
    };
  }, []);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (value === null) {
    throw new Error('useAppState must be used inside <AppStateProvider>');
  }
  return value;
}
