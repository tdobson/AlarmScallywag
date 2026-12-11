/**
 * @fileoverview Helpers for the alarm session tests: a recording fake AlarmPlatform that can fire
 * rings, and fake motion and power sources that tests feed by hand. Not used by the app.
 */
import { NO_SOURCE, NOT_RINGING } from '@/services/alarm-platform-shared';
import type {
  AlarmPlatform,
  MotionSource,
  PowerSource,
  RingEvent,
  RingingState,
  RingSource,
} from '@/types/platform.types';

export interface RingPlatform extends AlarmPlatform {
  ringing: RingingState;
  scheduleAlarms: jest.Mock<Promise<void>, Parameters<AlarmPlatform['scheduleAlarms']>>;
  scheduleSnooze: jest.Mock<Promise<void>, Parameters<AlarmPlatform['scheduleSnooze']>>;
  cancelSnooze: jest.Mock<Promise<void>, []>;
  startRinging: jest.Mock<Promise<void>, Parameters<AlarmPlatform['startRinging']>>;
  updateRinging: jest.Mock<Promise<void>, Parameters<AlarmPlatform['updateRinging']>>;
  stopRinging: jest.Mock<Promise<void>, []>;
  getRingingState: jest.Mock<Promise<RingingState>, []>;
  /** Plays a scheduled alarm or snooze going off (of no known alarm unless the event says). */
  fire(event: RingEventInput): void;
}

/** A ring event; which alarm it belongs to may be left out (not known). */
export type RingEventInput = Omit<RingEvent, 'alarmId' | 'module'> & Partial<RingSource>;

export function ringPlatform(): RingPlatform {
  let listener: ((event: RingEvent) => void) | null = null;
  const done = async () => undefined;
  const platform: RingPlatform = {
    kind: 'fallback',
    ringing: { ...NOT_RINGING },
    configure: done,
    scheduleAlarms: jest.fn(async (_rings) => undefined),
    scheduleSnooze: jest.fn(async (_triggerAt, _source) => undefined),
    cancelSnooze: jest.fn(done),
    startRinging: jest.fn(async (options) => {
      platform.ringing = {
        ringing: true,
        startedAt: Date.now(),
        kind: 'alarm',
        test: options.test,
        ...(options.source ?? NO_SOURCE),
      };
    }),
    updateRinging: jest.fn(async (_output) => undefined),
    stopRinging: jest.fn(async () => {
      platform.ringing = { ...NOT_RINGING };
    }),
    getRingingState: jest.fn(async () => ({ ...platform.ringing })),
    onRing(next) {
      listener = next;
      return () => {
        listener = null;
      };
    },
    getCapabilities: jest.fn(),
    requestPermissions: jest.fn(),
    openSettings: jest.fn(done),
    fire(input) {
      const event: RingEvent = { ...NO_SOURCE, ...input };
      platform.ringing = {
        ringing: true,
        startedAt: event.startedAt,
        kind: event.kind,
        test: false,
        alarmId: event.alarmId,
        module: event.module,
      };
      listener?.(event);
    },
  };
  return platform;
}

export interface FakeMotion extends MotionSource {
  available: boolean;
  subscribers: number;
  emit(x: number, y: number, z: number): void;
}

export function fakeMotion(available = true): FakeMotion {
  let listener: ((x: number, y: number, z: number) => void) | null = null;
  const motion: FakeMotion = {
    available,
    subscribers: 0,
    isAvailable: async () => motion.available,
    subscribe(_intervalMs, next) {
      listener = next;
      motion.subscribers++;
      return () => {
        listener = null;
        motion.subscribers--;
      };
    },
    emit(x, y, z) {
      listener?.(x, y, z);
    },
  };
  return motion;
}

export interface FakePower extends PowerSource {
  emit(charging: boolean): void;
}

export function fakePower(): FakePower {
  let listener: ((charging: boolean) => void) | null = null;
  return {
    isAvailable: async () => true,
    subscribe(next) {
      listener = next;
      return () => {
        listener = null;
      };
    },
    emit(charging) {
      listener?.(charging);
    },
  };
}
