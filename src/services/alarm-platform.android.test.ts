/**
 * @fileoverview The Android AlarmPlatform passes everything through to the native module with the
 * right arguments and cleans up what comes back. jest-expo runs as iOS, so the .android.ts file
 * is imported directly and the native module is a fake.
 */
import type {
  AlarmScallywagNativeLike,
  NativeCapabilities,
  NativeRingEvent,
  NativeRingingState,
} from '../../modules/alarm-scallywag-native';
import { createAndroidAlarmPlatform, getAlarmPlatform } from './alarm-platform.android';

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
    scheduleAlarm: jest.fn(),
    cancelAlarm: jest.fn(),
    getScheduledAlarm: jest.fn(() => null),
    startRinging: jest.fn(),
    updateRinging: jest.fn(),
    stopRinging: jest.fn(),
    getRingingState: jest.fn(
      (): NativeRingingState => ({ ringing: false, startedAt: null, kind: null, test: false }),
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
  } satisfies AlarmScallywagNativeLike;
  const emitRing = (event: NativeRingEvent) => {
    for (const listener of ringListeners) {
      listener(event);
    }
  };
  return { native, emitRing, remove };
}

describe('Android AlarmPlatform', () => {
  it('passes ring defaults, alarms and rings to the native module', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await platform.configure({ volume: 0.8, vibrate: true, sound: 'system', timeoutMs: 300_000 });
    await platform.scheduleAlarm(1_765_000_000_000, 'snooze');
    await platform.cancelAlarm();
    await platform.startRinging({
      volume: 0.5,
      vibrate: false,
      sound: 'scallywag',
      test: true,
      timeoutMs: 120_000,
    });
    await platform.updateRinging({ playing: false, volume: 0.25, vibrate: true });
    await platform.stopRinging();
    await platform.openSettings('exactAlarm');

    expect(platform.kind).toBe('android');
    expect(native.configure).toHaveBeenCalledWith(0.8, true, 'system', 300_000);
    expect(native.scheduleAlarm).toHaveBeenCalledWith(1_765_000_000_000, 'snooze');
    expect(native.cancelAlarm).toHaveBeenCalled();
    expect(native.startRinging).toHaveBeenCalledWith(0.5, false, 'scallywag', true, 120_000);
    expect(native.updateRinging).toHaveBeenCalledWith(false, 0.25, true);
    expect(native.stopRinging).toHaveBeenCalled();
    expect(native.openSettings).toHaveBeenCalledWith('exactAlarm');
  });

  it('passes no timeout as 0, so the native ring never gives up by itself', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await platform.configure({ volume: 1, vibrate: false, sound: 'scallywag' });
    await platform.startRinging({ volume: 1, vibrate: false, sound: 'scallywag', test: false });

    expect(native.configure).toHaveBeenCalledWith(1, false, 'scallywag', 0);
    expect(native.startRinging).toHaveBeenCalledWith(1, false, 'scallywag', false, 0);
  });

  it('reports the ringing state', async () => {
    const { native } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);

    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: false,
      startedAt: null,
      kind: null,
      test: false,
    });
    native.getRingingState.mockReturnValue({
      ringing: true,
      startedAt: 1234,
      kind: 'snooze',
      test: false,
    });
    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: true,
      startedAt: 1234,
      kind: 'snooze',
      test: false,
    });
  });

  it('forwards onRing events and unsubscribes', () => {
    const { native, emitRing, remove } = fakeNative();
    const platform = createAndroidAlarmPlatform(native);
    const listener = jest.fn();

    const unsubscribe = platform.onRing(listener);
    emitRing({ kind: 'alarm', startedAt: 99 });
    unsubscribe();

    expect(native.addListener).toHaveBeenCalledWith('onRing', expect.any(Function));
    expect(listener).toHaveBeenCalledWith({ kind: 'alarm', startedAt: 99 });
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
    native.scheduleAlarm.mockImplementation(() => {
      throw new Error('The react context has been lost');
    });
    const platform = createAndroidAlarmPlatform(native);

    await expect(platform.scheduleAlarm(1, 'alarm')).rejects.toThrow('react context');
  });

  it('falls back to in-app timers without the native module (Expo Go, Jest)', () => {
    const platform = getAlarmPlatform();

    expect(platform.kind).toBe('fallback');
    expect(getAlarmPlatform()).toBe(platform);
  });
});
