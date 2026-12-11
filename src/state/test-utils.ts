/**
 * @fileoverview Helpers shared by the state tests: a recording fake AlarmPlatform and app data
 * builders. Not used by the app.
 */
import { defaultAppData } from '@/core/alarm/settings';
import { NOT_RINGING } from '@/services/alarm-platform-shared';
import type { Alarm } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
  RingEvent,
  RingingState,
  RingOptions,
  RingSource,
  ScheduledRing,
} from '@/types/platform.types';

export const ALL_CAPABILITIES: PlatformCapabilities = {
  backgroundAlarms: true,
  exactAlarms: true,
  fullScreenIntent: true,
  notifications: true,
};

export interface FakePlatform extends AlarmPlatform {
  /** Every call in order, as "configure", "schedule", "snooze" and so on. */
  calls: string[];
  ringing: RingingState;
  capabilities: PlatformCapabilities;
  configure: jest.Mock<Promise<void>, Parameters<AlarmPlatform['configure']>>;
  scheduleAlarms: jest.Mock<Promise<void>, Parameters<AlarmPlatform['scheduleAlarms']>>;
  scheduleSnooze: jest.Mock<Promise<void>, Parameters<AlarmPlatform['scheduleSnooze']>>;
  cancelSnooze: jest.Mock<Promise<void>, []>;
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
    scheduleAlarms: jest.fn(async (_rings: readonly ScheduledRing[]) => record('schedule')),
    scheduleSnooze: jest.fn(async (_triggerAt: number, _source: RingSource) => record('snooze')),
    cancelSnooze: jest.fn(async () => record('cancelSnooze')),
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

/** Default app data with its one alarm (and anything else) changed. */
export function appDataWith(alarm: Partial<Alarm> = {}, patch: Partial<AppData> = {}): AppData {
  const base = defaultAppData();
  return { ...base, ...patch, alarms: base.alarms.map((first) => ({ ...first, ...alarm })) };
}

/** Default app data with these alarms (and anything else changed). */
export function appDataWithAlarms(alarms: Alarm[], patch: Partial<AppData> = {}): AppData {
  return { ...defaultAppData(), ...patch, alarms };
}
