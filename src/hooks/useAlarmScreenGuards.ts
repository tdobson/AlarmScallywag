/**
 * @fileoverview While the Ring screen is up: keep the screen on, and swallow the Android back
 * button so it cannot be used to get away from a ringing alarm (Alarm::closeEvent ignored the
 * user closing the window).
 */
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export const KEEP_AWAKE_TAG = 'alarmscallywag-ring';

export function useAlarmScreenGuards(blockBack: boolean): void {
  useKeepAwake(KEEP_AWAKE_TAG, { suppressDeactivateWarnings: true });
  useEffect(() => {
    if (!blockBack) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [blockBack]);
}
