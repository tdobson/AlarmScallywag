/**
 * @fileoverview Helpers shared by the state tests: a recording fake AlarmPlatform and app data
 * builders. Not used by the app.
 */
import { defaultAppData } from '@/core/alarm/settings';
import { NOT_RINGING } from '@/services/alarm-platform-shared';
import type { AlarmState } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmKind,
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
  RingEvent,
  RingingState,
  RingOptions,
} from '@/types/platform.types';

export const ALL_CAPABILITIES: PlatformCapabilities = {
  backgroundAlarms: true,
  exactAlarms: true,
  fullScreenIntent: true,
  notifications: true,
};

export interface FakePlatform extends AlarmPlatform {
  /** Every call in order, as "configure", "schedule", "cancel" and so on. */
  calls: string[];
  ringing: RingingState;
  capabilities: PlatformCapabilities;
  configure: jest.Mock<Promise<void>, Parameters<AlarmPlatform['configure']>>;
  scheduleAlarm: jest.Mock<Promise<void>, Parameters<AlarmPlatform['scheduleAlarm']>>;
  cancelAlarm: jest.Mock<Promise<void>, []>;
  getCapabilities: jest.Mock<Promise<PlatformCapabilities>, []>;
  requestPermissions: jest.Mock<Promise<PlatformCapabilities>, []>;
  openSettings: jest.Mock<Promise<void>, Parameters<AlarmPlatform['openSettings']>>;
}

export function fakePlatform(): FakePlatform {
  const calls: string[] = [];
  const record = (name: string) => {
    calls.push(name);
  };
  const platform: FakePlatform = {
    kind: 'fallback',
    calls,
    ringing: { ...NOT_RINGING },
    capabilities: { ...ALL_CAPABILITIES, notifications: false },
    configure: jest.fn(async (_options: Omit<RingOptions, 'test'>) => record('configure')),
    scheduleAlarm: jest.fn(async (_triggerAt: number, _kind: AlarmKind) => record('schedule')),
    cancelAlarm: jest.fn(async () => record('cancel')),
    startRinging: async () => record('startRinging'),
    updateRinging: async () => record('updateRinging'),
    stopRinging: async () => record('stopRinging'),
    getRingingState: async () => ({ ...platform.ringing }),
    onRing: (_listener: (event: RingEvent) => void) => () => undefined,
    getCapabilities: jest.fn(async () => ({ ...platform.capabilities })),
    requestPermissions: jest.fn(async () => {
      record('requestPermissions');
      platform.capabilities = { ...platform.capabilities, notifications: true };
      return { ...platform.capabilities };
    }),
    openSettings: jest.fn(async (_page: PlatformSettingsPage) => record('openSettings')),
  };
  return platform;
}

/** Default app data with the alarm (and anything else) changed. */
export function appDataWith(
  alarm: Partial<AlarmState> = {},
  patch: Partial<AppData> = {},
): AppData {
  const base = defaultAppData();
  return { ...base, ...patch, alarm: { ...base.alarm, ...alarm } };
}
