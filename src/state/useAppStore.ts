/**
 * @fileoverview The persisted app data behind AppStateProvider: loads it once, runs every change
 * through reduceApp, hands the platform effects to a serial queue and saves (coalesced).
 */
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadAppData, saveAppData } from '@/services/storage';
import type { AppData } from '@/types/app.types';
import type { AlarmPlatform } from '@/types/platform.types';
import { createEffectQueue } from './alarm-schedule';
import { type AppAction, reduceApp } from './app-reducer';
import { createSaveCoalescer } from './save-coalescer';

export interface AppStore {
  /** null until loaded. */
  data: AppData | null;
  /** The latest data, also between a dispatch and the next render. */
  dataRef: RefObject<AppData | null>;
  /** Does nothing before the data has loaded. */
  dispatch(action: AppAction): void;
  /** Write any waiting save now. */
  flush(): Promise<void>;
}

export function useAppStore(platform: AlarmPlatform, saveDelayMs: number): AppStore {
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  const queue = useMemo(() => createEffectQueue(platform), [platform]);
  const saver = useMemo(() => createSaveCoalescer(saveAppData, saveDelayMs), [saveDelayMs]);

  useEffect(() => {
    let cancelled = false;
    void loadAppData().then((loaded) => {
      if (!cancelled) {
        dataRef.current = loaded;
        setData(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing typed in the last moment before closing is lost.
  useEffect(
    () => () => {
      void saver.flush();
    },
    [saver],
  );

  const dispatch = useCallback(
    (action: AppAction) => {
      const current = dataRef.current;
      if (current === null) {
        return;
      }
      const { data: next, effects } = reduceApp(current, action);
      void queue.run(effects);
      if (next === current) {
        return;
      }
      dataRef.current = next;
      setData(next);
      saver.schedule(next);
    },
    [queue, saver],
  );

  return { data, dataRef, dispatch, flush: saver.flush };
}
