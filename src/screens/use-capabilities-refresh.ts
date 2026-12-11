/**
 * @fileoverview Re-reads the platform capabilities when the screen gains focus and when the app
 * comes back to the foreground (for example after the user changed a permission in Android's
 * settings). The latest refreshCapabilities is kept in a ref, so a provider that hands out a new
 * function on every render cannot cause a refresh loop.
 */
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { APP_NAME } from '@/constants/brand';
import { useAppState } from '@/state/AppStateProvider';

export function useCapabilitiesRefresh(): void {
  const { refreshCapabilities } = useAppState();
  const latest = useRef(refreshCapabilities);
  useEffect(() => {
    latest.current = refreshCapabilities;
  }, [refreshCapabilities]);

  useFocusEffect(
    useCallback(() => {
      const refresh = () => {
        latest
          .current()
          .catch((error: unknown) => console.warn(`${APP_NAME}: capability check failed`, error));
      };
      refresh();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          refresh();
        }
      });
      return () => subscription.remove();
    }, []),
  );
}
