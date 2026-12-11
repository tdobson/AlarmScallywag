/**
 * @fileoverview The persisted app data (one JSON blob in AsyncStorage / localStorage).
 */
import type { Alarm, AlarmHistory, AlarmSettings } from '@/types/alarm.types';

/**
 * 2: a list of alarms, each with its own type and repeat days. Version 1 had one one-shot alarm
 * (`alarm`) and the alarm type in the settings (`settings.module`); sanitizeAppData moves such
 * data over.
 */
export const APP_DATA_VERSION = 2;

export interface AppData {
  version: typeof APP_DATA_VERSION;
  settings: AlarmSettings;
  /** In the order the user added them. May be empty. */
  alarms: Alarm[];
  history: AlarmHistory;
  /** Best free-play Blubbels score. */
  blubbelsHighScore: number;
  /** Best free-play Plop score. */
  plopHighScore: number;
}
