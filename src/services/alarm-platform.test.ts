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
    await platform.configure({ volume: 1, vibrate: true, sound: 'classic' });

    await platform.scheduleAlarms([
      { alarmId: 'a1', triggerAt: START + 2000, module: 'movement', repeating: true, label: '' },
    ]);
    jest.advanceTimersByTime(2000);

    expect(onRing).toHaveBeenCalledWith({
      kind: 'alarm',
      startedAt: START + 2000,
      alarmId: 'a1',
      module: 'movement',
    });
    expect(vibration.start).toHaveBeenCalled();
    await expect(platform.getRingingState()).resolves.toEqual({
      ringing: true,
      startedAt: START + 2000,
      kind: 'alarm',
      test: false,
      alarmId: 'a1',
      module: 'movement',
    });
  });

  it('pauses vibration with the sound and stops for good', async () => {
    const vibration = fakeVibration();
    const platform = createFallbackAlarmPlatform({ now: () => Date.now(), vibration });
    await platform.startRinging({ volume: 1, vibrate: true, sound: 'classic', test: true });

    await platform.updateRinging({ playing: false, volume: 0, vibrate: true });
    expect(vibration.active).toBe(false);
    await platform.updateRinging({ playing: true, volume: 1, vibrate: true });
    expect(vibration.active).toBe(true);
    await platform.stopRinging();

    expect(vibration.active).toBe(false);
    await expect(platform.getRingingState()).resolves.toMatchObject({ ringing: false });
  });

  it('rings a snooze for its alarm, and cancels one', async () => {
    const platform = createFallbackAlarmPlatform({
      now: () => Date.now(),
      vibration: fakeVibration(),
    });
    const onRing = jest.fn();
    platform.onRing(onRing);
    const source = { alarmId: 'a1', module: 'normal' } as const;

    await platform.scheduleSnooze(START + 1000, source);
    jest.advanceTimersByTime(1000);
    expect(onRing).toHaveBeenCalledWith({ kind: 'snooze', startedAt: START + 1000, ...source });
    await platform.scheduleSnooze(START + 9000, source);
    await platform.cancelSnooze();
    jest.advanceTimersByTime(10_000);

    expect(onRing).toHaveBeenCalledTimes(1);
  });

  it('an empty schedule cancels every alarm', async () => {
    const platform = createFallbackAlarmPlatform({
      now: () => Date.now(),
      vibration: fakeVibration(),
    });
    const onRing = jest.fn();
    platform.onRing(onRing);

    await platform.scheduleAlarms([
      { alarmId: 'a1', triggerAt: START + 1000, module: 'normal', repeating: false, label: '' },
    ]);
    await platform.scheduleAlarms([]);
    jest.advanceTimersByTime(5000);

    expect(onRing).not.toHaveBeenCalled();
  });

  it('a ring started for an alarm says which, a test never does', async () => {
    const platform = createFallbackAlarmPlatform({
      now: () => Date.now(),
      vibration: fakeVibration(),
    });
    const source = { alarmId: 'a1', module: 'normal' } as const;

    await platform.startRinging({
      volume: 1,
      vibrate: false,
      sound: 'classic',
      test: false,
      source,
    });
    await expect(platform.getRingingState()).resolves.toMatchObject(source);
    await platform.startRinging({
      volume: 1,
      vibrate: false,
      sound: 'classic',
      test: true,
      source,
    });
    await expect(platform.getRingingState()).resolves.toMatchObject({
      alarmId: null,
      module: null,
    });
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
