/**
 * @fileoverview The persisted app data (one JSON blob in AsyncStorage / localStorage).
 */
import type { AlarmHistory, AlarmSettings, AlarmState } from '@/types/alarm.types';

export const APP_DATA_VERSION = 1;

export interface AppData {
  version: typeof APP_DATA_VERSION;
  settings: AlarmSettings;
  alarm: AlarmState;
  history: AlarmHistory;
  /** Best free-play Blubbels score. */
  blubbelsHighScore: number;
  /** Best free-play Plop score. */
  plopHighScore: number;
}
