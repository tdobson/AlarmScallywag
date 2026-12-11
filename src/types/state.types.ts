/**
 * @fileoverview The app state contract used by every screen (src/state/AppStateProvider.tsx).
 */
import type {
  AlarmDraft,
  AlarmPatch,
  AlarmSettings,
  AlarmTime,
  SessionEvent,
  SessionState,
} from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
} from '@/types/platform.types';

/**
 * Changes to the app data. Every change to an alarm reschedules all of them on the platform.
 * History follows mainwindow.cpp: switching an alarm on counts its time, switching it off (or
 * deleting it while on) uncounts it, and a new time while on moves the count.
 */
export interface AppActions {
  /** Adds an alarm (on, once and of the default type unless the draft says so). Returns its id. */
  addAlarm(draft: AlarmDraft): string;
  /** Changes an alarm. Does nothing for an unknown id or a patch that changes nothing. */
  updateAlarm(id: string, patch: AlarmPatch): void;
  /** An alarm's switch. */
  setAlarmEnabled(id: string, enabled: boolean): void;
  deleteAlarm(id: string): void;
  /** Tapping a time in "Previous alarms": put that time on alarm `id` and switch it on. */
  setAlarmFromHistory(id: string, time: AlarmTime): void;
  updateSettings(patch: Partial<AlarmSettings>): void;
  addFavorite(time: AlarmTime): void;
  removeHistoryItem(list: 'used' | 'favorites', key: string): void;
  clearHistory(): void;
  /** Free-play result. Returns true when it is a new best. */
  recordBlubbelsScore(score: number): boolean;
  /** Free-play Plop result. Returns true when it is a new best. */
  recordPlopScore(score: number): boolean;
  /**
   * A real ring is over (dismissed, or taken over by another alarm's ring): a one-shot alarm is
   * now off, and the schedule is handed to the platform again. alarmId null: a ring whose alarm
   * is not known, which finishes every one-shot alarm that is due.
   */
  alarmFinished(alarmId: string | null): void;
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
  /** "Test alarm" in the Home menu: ring the default alarm type as a test (always closable). */
  startTest(): void;
  /** Leave the Ring screen once the session is dismissed. Does nothing while it still rings. */
  close(): void;
}
