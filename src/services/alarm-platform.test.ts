/**
 * @fileoverview The fallback AlarmPlatform (iOS, tests, Expo Go): in-app timers and vibration.
 */
import { Vibration } from 'react-native';
import { getAlarmPlatform } from './alarm-platform';
import { createFallbackAlarmPlatform, createNativeVibrationLoop } from './alarm-platform-fallback';
import type { VibrationLoop } from './alarm-platform-shared';

const START = Date.UTC(2026, 11, 10, 6, 0, 0);

function fakeVibration(): VibrationLoop & { start: jest.Mock; stop: jest.Mock } {
  let active = false;
  return {
    get active() {
      return active;
    },
    start: jest.fn(() => {
      active = true;
    }),
    stop: jest.fn(() => {
      active = false;
    }),
  };
}

describe('fallback AlarmPlatform', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rings when a scheduled alarm is due, vibrating if configured', async () => {
    const vibration = fakeVibration();
    const platform = createFallbackAlarmPlatform({ now: () => Date.now(), vibration });
    const onRing = jest.fn();
    platform.onRing(onRing);
    await platform.configure({ volume: 1, vibrate: true, sound: 'scallywag' });

    await platform.scheduleAlarm(START + 2000, 'alarm');
    jest.advanceTimersByTime(2000);

    expect(onRing).toHaveBeenCalledWith({ kind: 'alarm', startedAt: START + 2000 });
    expect(vibration.start).toHaveBeenCalled();
    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: true,
      startedAt: START + 2000,
      kind: 'alarm',
      test: false,
    });
  });

  it('pauses vibration with the sound and stops for good', async () => {
    const vibration = fakeVibration();
    const platform = createFallbackAlarmPlatform({ now: () => Date.now(), vibration });
    await platform.startRinging({ volume: 1, vibrate: true, sound: 'scallywag', test: true });

    await platform.updateRinging({ playing: false, volume: 0, vibrate: true });
    expect(vibration.active).toBe(false);
    await platform.updateRinging({ playing: true, volume: 1, vibrate: true });
    expect(vibration.active).toBe(true);
    await platform.stopRinging();

    expect(vibration.active).toBe(false);
    await expect(platform.getRingingState()).resolves.toMatchObject({ ringing: false });
  });

  it('cancels a pending alarm', async () => {
    const platform = createFallbackAlarmPlatform({
      now: () => Date.now(),
      vibration: fakeVibration(),
    });
    const onRing = jest.fn();
    platform.onRing(onRing);

    await platform.scheduleAlarm(START + 1000, 'snooze');
    await platform.cancelAlarm();
    jest.advanceTimersByTime(5000);

    expect(onRing).not.toHaveBeenCalled();
  });

  it('says alarms only work with the app open', async () => {
    const platform = createFallbackAlarmPlatform({
      now: () => Date.now(),
      vibration: fakeVibration(),
    });

    await expect(platform.requestPermissions()).resolves.toMatchObject({ backgroundAlarms: false });
    await expect(platform.getCapabilities()).resolves.toMatchObject({ backgroundAlarms: false });
    await expect(platform.openSettings('app')).resolves.toBeUndefined();
  });

  it('getAlarmPlatform returns one shared fallback instance', () => {
    expect(getAlarmPlatform().kind).toBe('fallback');
    expect(getAlarmPlatform()).toBe(getAlarmPlatform());
  });
});

describe('createNativeVibrationLoop', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('buzzes 900 ms every 1.9 s with React Native Vibration and cancels on stop', () => {
    const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
    const cancel = jest.spyOn(Vibration, 'cancel').mockImplementation(() => {});
    const loop = createNativeVibrationLoop();

    loop.start();
    jest.advanceTimersByTime(1900 * 2);
    loop.stop();
    jest.advanceTimersByTime(1900 * 2);

    expect(vibrate).toHaveBeenCalledTimes(3);
    expect(vibrate).toHaveBeenCalledWith(900);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(loop.active).toBe(false);
  });
});
