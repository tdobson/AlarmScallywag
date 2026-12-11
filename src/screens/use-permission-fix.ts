/**
 * @fileoverview Runs a PermissionFix through the app state, then re-reads the capabilities.
 */
import { useCallback } from 'react';
import { APP_NAME } from '@/constants/brand';
import { useAppState } from '@/state/AppStateProvider';
import type { PermissionFix } from './permissions';

export function usePermissionFix(): (fix: PermissionFix) => void {
  const { requestPermissions, openPlatformSettings, refreshCapabilities } = useAppState();
  return useCallback(
    (fix: PermissionFix) => {
      const run = fix.type === 'request' ? requestPermissions() : openPlatformSettings(fix.page);
      run
        .then(refreshCapabilities)
        .catch((error: unknown) => console.warn(`${APP_NAME}: permission fix failed`, error));
    },
    [requestPermissions, openPlatformSettings, refreshCapabilities],
  );
}
