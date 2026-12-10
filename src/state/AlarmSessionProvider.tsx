/**
 * @fileoverview STUB, replaced by the ring track: the live alarm session.
 */
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { AlarmSessionValue } from '@/types/state.types';

const AlarmSessionContext = createContext<AlarmSessionValue | null>(null);

interface AlarmSessionProviderProps {
  children: ReactNode;
}

export function AlarmSessionProvider({ children }: AlarmSessionProviderProps) {
  const value = useMemo<AlarmSessionValue>(
    () => ({
      session: null,
      now: Date.now(),
      send: () => undefined,
      startTest: () => undefined,
      close: () => undefined,
    }),
    [],
  );
  return <AlarmSessionContext.Provider value={value}>{children}</AlarmSessionContext.Provider>;
}

export function useAlarmSession(): AlarmSessionValue {
  const value = useContext(AlarmSessionContext);
  if (value === null) {
    throw new Error('useAlarmSession must be used inside <AlarmSessionProvider>');
  }
  return value;
}
