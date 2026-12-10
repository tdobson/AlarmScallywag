/**
 * @fileoverview The app state contract used by every screen (src/state/AppStateProvider.tsx).
 */
import type { AlarmSettings, AlarmTime } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
} from '@/types/platform.types';

export interface AppActions {
  /** The spinners settled on a new time. Reschedules when the alarm is on (history moves too). */
  setAlarmTime(time: AlarmTime): void;
  /** The alarm switch. On: schedule the next occurrence and count it in history. Off: cancel and uncount. */
  setAlarmEnabled(enabled: boolean): void;
  /** Tapping a time in "Previous alarms": set that time and switch the alarm on. */
  setAlarmFromHistory(time: AlarmTime): void;
  updateSettings(patch: Partial<AlarmSettings>): void;
  addFavorite(time: AlarmTime): void;
  removeHistoryItem(list: 'used' | 'favorites', key: string): void;
  clearHistory(): void;
  /** Free-play result. Returns true when it is a new best. */
  recordBlubbelsScore(score: number): boolean;
  /** The ringing alarm was dismissed: the one-shot alarm is now off. */
  alarmFinished(): void;
}

export interface AppStateValue {
  data: AppData;
  actions: AppActions;
  platform: AlarmPlatform;
  /** null until the first check finishes. */
  capabilities: PlatformCapabilities | null;
  refreshCapabilities(): Promise<void>;
  requestPermissions(): Promise<void>;
  openPlatformSettings(page: PlatformSettingsPage): Promise<void>;
}
