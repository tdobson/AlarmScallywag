/**
 * @fileoverview The app state contract used by every screen (src/state/AppStateProvider.tsx).
 */
import type { AlarmSettings, AlarmTime, SessionEvent, SessionState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
} from '@/types/platform.types';

export interface AppActions {
  /** A new alarm time was picked. Reschedules when the alarm is on (history moves too). */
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
  /** Free-play Plop result. Returns true when it is a new best. */
  recordPlopScore(score: number): boolean;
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

/** A SessionEvent without its timestamp: the session provider stamps `now` itself. */
export type SessionInput = SessionEvent extends infer E
  ? E extends { now: number }
    ? Omit<E, 'now'>
    : never
  : never;

/**
 * The live alarm session (src/state/AlarmSessionProvider.tsx, useAlarmSession()).
 * While `session` is not null the navigator shows only the Ring screen.
 */
export interface AlarmSessionValue {
  /**
   * The current ring, or null. A session that reaches phase 'dismissed' stays here (so the
   * Ring screen can show "Congratulations!") until close() is called.
   */
  session: SessionState | null;
  /** Epoch ms of the last 1 s tick, for countdowns. */
  now: number;
  /** Send an event to the session; the provider adds `now` and drives the platform. */
  send(event: SessionInput): void;
  /** "Test alarm" in the Home menu: ring the current alarm type as a test (always closable). */
  startTest(): void;
  /** Leave the Ring screen once the session is dismissed. Does nothing while it still rings. */
  close(): void;
}
