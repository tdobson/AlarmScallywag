/**
 * @fileoverview The Android AlarmPlatform passes everything through to the native module with the
 * right arguments and cleans up what comes back. jest-expo runs as iOS, so the .android.ts file
 * is imported directly and the native module is a fake.
 */
import type {
  NativeCapabilities,
  NativeRingEvent,
  NativeRingingState,
  WakeypopNativeLike,
} from '../../modules/wakeypop-native';
import { createAndroidAlarmPlatform, getAlarmPlatform } from './alarm-platform.android';

const RING = {
  alarmId: 'a1',
  triggerAt: 1_765_000_000_000,
  module: 'blubbels',
  repeating: true,
  label: 'Bins out',
} as const;

const CAPABILITIES: NativeCapabilities = {
  backgroundAlarms: true,
  exactAlarms: true,
  fullScreenIntent: false,
  notifications: true,
};

function fakeNative() {
  const ringListeners = new Set<(event: NativeRingEvent) => void>();
  const remove = jest.fn();
  const native = {
    configure: jest.fn(),
    scheduleAlarms: jest.fn(),
    scheduleSnooze: jest.fn(),
    cancelSnooze: jest.fn(),
    startRinging: jest.fn(),
    updateRinging: jest.fn(),
    stopRinging: jest.fn(),
    getRingingState: jest.fn(
      (): NativeRingingState => ({
        ringing: false,
        startedAt: null,
        kind: null,
        test: false,
        alarmId: null,
        module: null,
      }),
    ),
    getCapabilities: jest.fn(() => CAPABILITIES),
    requestNotificationPermission: jest.fn(async () => ({
      status: 'granted' as const,
      granted: true,
      canAskAgain: true,
      expires: 'never' as const,
    })),
    openSettings: jest.fn(),
    addListener: jest.fn((_name: 'onRing', listener: (event: NativeRingEvent) => void) => {
      ringListeners.add(listener);
      return { remove };
    }),
  } satisfies WakeypopNativeLike;
  const emitRing = (event: NativeRingEvent) => {
    for (const listener of ringListeners) {
      listener(event);
    }
  };
  return { native, emitRing, remove };
}

describe('Android AlarmPlatform', () => {
  it('passes ring defaults, the schedule, the snooze and rings to the native module', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await platform.configure({ volume: 0.8, vibrate: true, sound: 'system', timeoutMs: 300_000 });
    await platform.scheduleAlarms([RING]);
    await platform.scheduleSnooze(1_765_000_000_000, { alarmId: 'a1', module: 'normal' });
    await platform.scheduleSnooze(1_765_000_600_000, { alarmId: null, module: null });
    await platform.cancelSnooze();
    await platform.startRinging({
      volume: 0.5,
      vibrate: false,
      sound: 'classic',
      test: true,
      timeoutMs: 120_000,
    });
    await platform.updateRinging({ playing: false, volume: 0.25, vibrate: true });
    await platform.stopRinging();
    await platform.openSettings('exactAlarm');

    expect(platform.kind).toBe('android');
    expect(native.configure).toHaveBeenCalledWith(0.8, true, 'system', 300_000);
    expect(native.scheduleAlarms).toHaveBeenCalledWith([RING]);
    expect(native.scheduleSnooze).toHaveBeenNthCalledWith(1, 1_765_000_000_000, 'a1', 'normal');
    expect(native.scheduleSnooze).toHaveBeenNthCalledWith(2, 1_765_000_600_000, '', '');
    expect(native.cancelSnooze).toHaveBeenCalled();
    expect(native.startRinging).toHaveBeenCalledWith(0.5, false, 'classic', true, 120_000, '', '');
    expect(native.updateRinging).toHaveBeenCalledWith(false, 0.25, true);
    expect(native.stopRinging).toHaveBeenCalled();
    expect(native.openSettings).toHaveBeenCalledWith('exactAlarm');
  });

  it('passes no timeout as 0, so the native ring never gives up by itself', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await platform.configure({ volume: 1, vibrate: false, sound: 'classic' });
    await platform.startRinging({ volume: 1, vibrate: false, sound: 'classic', test: false });

    expect(native.configure).toHaveBeenCalledWith(1, false, 'classic', 0);
    expect(native.startRinging).toHaveBeenCalledWith(1, false, 'classic', false, 0, '', '');
  });

  it('tells the native ring which alarm it rings for, but never for a test', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);
    const source = { alarmId: 'a1', module: 'movement' } as const;

    await platform.startRinging({
      volume: 1,
      vibrate: false,
      sound: 'classic',
      test: false,
      source,
    });
    await platform.startRinging({
      volume: 1,
      vibrate: false,
      sound: 'classic',
      test: true,
      source,
    });

    expect(native.startRinging).toHaveBeenNthCalledWith(
      1,
      1,
      false,
      'classic',
      false,
      0,
      'a1',
      'movement',
    );
    expect(native.startRinging).toHaveBeenNthCalledWith(2, 1, false, 'classic', true, 0, '', '');
  });

  it('reports the ringing state', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: false,
      startedAt: null,
      kind: null,
      test: false,
      alarmId: null,
      module: null,
    });
    native.getRingingState.mockReturnValue({
      ringing: true,
      startedAt: 1234,
      kind: 'snooze',
      test: false,
      alarmId: 'a1',
      module: 'movement',
    });
    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: true,
      startedAt: 1234,
      kind: 'snooze',
      test: false,
      alarmId: 'a1',
      module: 'movement',
    });
    native.getRingingState.mockReturnValue({
      ringing: true,
      startedAt: 1234,
      kind: 'alarm',
      test: false,
      alarmId: '',
      module: 'bogus',
    });
    await expect(platform.getRingingState()).resolves.toMatchObject({
      alarmId: null,
      module: null,
    });
  });

  it('forwards onRing events and unsubscribes', () => {
    const { native, emitRing, remove } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);
    const listener = jest.fn();

    const unsubscribe = platform.onRing(listener);
    emitRing({ kind: 'alarm', startedAt: 99, alarmId: 'a1', module: 'normal' });
    unsubscribe();

    expect(native.addListener).toHaveBeenCalledWith('onRing', expect.any(Function));
    expect(listener).toHaveBeenCalledWith({
      kind: 'alarm',
      startedAt: 99,
      alarmId: 'a1',
      module: 'normal',
    });
    expect(remove).toHaveBeenCalled();
  });

  it('asks for notification permission, then reports the capabilities', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await expect(platform.requestPermissions()).resolves.toEqual(CAPABILITIES);
    await expect(platform.getCapabilities()).resolves.toEqual(CAPABILITIES);
    expect(native.requestNotificationPermission).toHaveBeenCalledTimes(1);
  });

  it('turns native errors into rejections', async () => {
    const { native } = fakeNative();
    native.scheduleAlarms.mockImplementation(() => {
      throw new Error('The react context has been lost');
    });
    const platform = createAndroidAlarmPlatform(native);

    await expect(platform.scheduleAlarms([RING])).rejects.toThrow('react context');
  });

  it('falls back to in-app timers without the native module (Expo Go, Jest)', () => {
    const platform = getAlarmPlatform();

    expect(platform.kind).toBe('fallback');
    expect(getAlarmPlatform()).toBe(platform);
  });
});
