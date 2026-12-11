/**
 * @fileoverview The alarm session provider with a fake platform, fake sensors, in-memory storage
 * and fake timers: rings, ticks, sound updates, snoozes, test alarms, restoring on launch, and
 * the Movement sensors.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { startSession } from '@/core/alarm/session';
import { defaultAppData } from '@/core/alarm/settings';
import { alarmWith } from '@/core/alarm/test-utils';
import { NOT_RINGING } from '@/services/alarm-platform-shared';
import { loadSession, saveSession } from '@/services/storage';
import type { Alarm, AlarmSettings, SessionState } from '@/types/alarm.types';
import type { AlarmSessionValue, AppStateValue } from '@/types/state.types';
import {
  type AlarmMotion,
  AlarmSessionProvider,
  useAlarmMotion,
  useAlarmSession,
} from './AlarmSessionProvider';
import { useAppState } from './AppStateProvider';
import {
  type FakeMotion,
  type FakePower,
  fakeMotion,
  fakePower,
  type RingPlatform,
  ringPlatform,
} from './alarm-session-test-utils';

jest.mock('./AppStateProvider', () => ({ useAppState: jest.fn() }));

const T0 = Date.UTC(2026, 11, 10, 6, 30);
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const A1 = alarmWith({ id: 'a1', module: 'blubbels' });
const RINGS_A1 = { alarmId: 'a1', module: 'blubbels' } as const;

let platform: RingPlatform;
let motionSource: FakeMotion;
let powerSource: FakePower;
let alarmFinished: jest.Mock;
let value: AlarmSessionValue;
let motion: AlarmMotion;

function Probe() {
  value = useAlarmSession();
  motion = useAlarmMotion();
  return null;
}

function provideSettings(patch: Partial<AlarmSettings>, alarms: Alarm[]) {
  const data = { ...defaultAppData(), settings: { ...DEFAULT_SETTINGS, ...patch }, alarms };
  const state: Partial<AppStateValue> = {
    data,
    platform,
    actions: { ...({} as AppStateValue['actions']), alarmFinished },
  };
  jest.mocked(useAppState).mockReturnValue(state as AppStateValue);
}

/** Lets the pending promises (storage, platform calls) settle. */
async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

/** Mounts the provider with these settings and alarms (by default the one alarm A1). */
async function mount(patch: Partial<AlarmSettings> = {}, alarms: Alarm[] = [A1]) {
  provideSettings(patch, alarms);
  render(
    <AlarmSessionProvider motionSource={motionSource} powerSource={powerSource}>
      <Probe />
    </AlarmSessionProvider>,
  );
  await flush();
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

function session(): SessionState {
  if (value.session === null) {
    throw new Error('no session');
  }
  return value.session;
}

function lastOutput() {
  return platform.updateRinging.mock.calls.at(-1)?.[0];
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  platform = ringPlatform();
  motionSource = fakeMotion();
  powerSource = fakePower();
  alarmFinished = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('a Blubbels alarm', () => {
  it('rings, pauses on activity, gets loud when idle, and ends on a winning score', async () => {
    await mount();
    expect(value.session).toBeNull();

    act(() => platform.fire({ kind: 'alarm', startedAt: T0, ...RINGS_A1 }));
    expect(session()).toMatchObject({
      module: 'blubbels',
      alarmId: 'a1',
      phase: 'ringing',
      test: false,
    });
    expect(lastOutput()).toEqual({ playing: true, volume: 0.8, vibrate: false });

    act(() => value.send({ type: 'activity' }));
    expect(lastOutput()).toEqual({ playing: false, volume: 0.8, vibrate: false });

    await advance(4 * SECOND);
    expect(session().playing).toBe(false);
    await advance(1 * SECOND);
    expect(session().playing).toBe(true);
    expect(lastOutput()).toEqual({ playing: true, volume: 0.8, vibrate: false });
    expect(value.now).toBe(T0 + 5 * SECOND);

    act(() => value.send({ type: 'gameOver', score: 300 }));
    expect(session().phase).toBe('ringing');
    expect(session().gameOver).toEqual({ score: 300, needed: 500, passed: false });
    act(() => value.send({ type: 'ackGameOver' }));
    expect(session().gameOver).toBeNull();

    act(() => value.send({ type: 'gameOver', score: 520 }));
    expect(session()).toMatchObject({ phase: 'dismissed', dismissReason: 'score' });
    expect(platform.stopRinging).toHaveBeenCalledTimes(1);
    expect(platform.cancelSnooze).toHaveBeenCalledTimes(1);
    expect(alarmFinished).toHaveBeenCalledWith('a1');
    await flush();
    expect((await loadSession())?.phase).toBe('dismissed');

    act(() => value.close());
    expect(value.session).toBeNull();
    await flush();
    expect(await loadSession()).toBeNull();
  });

  it('does not close while it still rings', async () => {
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.close());
    expect(session().phase).toBe('ringing');
  });

  it('gives up after the timeout and then allows Stop', async () => {
    await mount({ alarmTimeoutMin: 1 });
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    await advance(61 * SECOND);
    expect(session().phase).toBe('gaveUp');
    expect(lastOutput()?.playing).toBe(false);

    act(() => value.send({ type: 'stop' }));
    expect(session()).toMatchObject({ phase: 'dismissed', dismissReason: 'stopped' });
    expect(alarmFinished).toHaveBeenCalledWith(null);
  });

  it('rings again at once when the app goes to the background after a move', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: jest.fn() };
    });
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.send({ type: 'activity' }));
    expect(lastOutput()?.playing).toBe(false);

    act(() => {
      for (const listener of listeners) {
        listener('background');
      }
    });
    expect(lastOutput()).toEqual({ playing: true, volume: 0.8, vibrate: false });
  });

  it('gives up instead of ringing again when it goes to the background past its timeout', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: jest.fn() };
    });
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.send({ type: 'activity' }));
    const calls = platform.updateRinging.mock.calls.length;

    // The clock moves on without the 1 s tick (the app was away before it could run).
    jest.setSystemTime(T0 + 5 * MINUTE + SECOND);
    act(() => {
      for (const listener of listeners) {
        listener('background');
      }
    });

    expect(session().phase).toBe('gaveUp');
    const sent = platform.updateRinging.mock.calls.slice(calls).map(([output]) => output.playing);
    expect(sent).not.toContain(true);
  });

  it('ignores a second report of the same ring, and a new ring while one is going on', async () => {
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.send({ type: 'activity' }));
    const first = session();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 + 5 }));
    expect(value.session).toBe(first);
  });

  it('rings with the type of the alarm that rang, the default type for a ring with no alarm', async () => {
    const wake = alarmWith({ id: 'wake', module: 'normal' });
    await mount({ defaultModule: 'movement' }, [A1, wake]);

    act(() => platform.fire({ kind: 'alarm', startedAt: T0, alarmId: 'wake', module: 'blubbels' }));
    expect(session()).toMatchObject({ alarmId: 'wake', module: 'normal' });
    act(() => value.send({ type: 'stop' }));
    act(() => value.close());

    act(() => platform.fire({ kind: 'alarm', startedAt: T0 + MINUTE }));
    expect(session()).toMatchObject({ alarmId: null, module: 'movement' });
    await flush();
  });

  it('uses the type the ring carries when its alarm has been deleted', async () => {
    await mount({ defaultModule: 'movement' }, []);
    act(() => platform.fire({ kind: 'alarm', startedAt: T0, alarmId: 'gone', module: 'normal' }));
    expect(session()).toMatchObject({ alarmId: 'gone', module: 'normal' });
  });

  it('a ring of another alarm takes over: the first one finishes and its snooze goes', async () => {
    const wake = alarmWith({ id: 'wake', module: 'normal' });
    await mount({}, [A1, wake]);
    act(() => platform.fire({ kind: 'alarm', startedAt: T0, ...RINGS_A1 }));
    act(() => value.send({ type: 'snooze' }));

    act(() => platform.fire({ kind: 'alarm', startedAt: T0 + MINUTE, alarmId: 'wake' }));

    expect(session()).toMatchObject({ alarmId: 'wake', module: 'normal', phase: 'ringing' });
    expect(alarmFinished).toHaveBeenCalledWith('a1');
    expect(platform.cancelSnooze).toHaveBeenCalled();
  });

  it('a later ring of the same alarm rings afresh, though the one before gave up', async () => {
    const daily = alarmWith({ id: 'daily', module: 'normal', repeatDays: [0, 1, 2, 3, 4, 5, 6] });
    await mount({}, [daily]);
    act(() => platform.fire({ kind: 'alarm', startedAt: T0, alarmId: 'daily' }));
    await advance(6 * MINUTE);
    expect(session().phase).toBe('gaveUp');

    const tomorrow = T0 + 24 * 60 * MINUTE;
    jest.setSystemTime(tomorrow);
    act(() => platform.fire({ kind: 'alarm', startedAt: tomorrow, alarmId: 'daily' }));
    await advance(SECOND);

    expect(session()).toMatchObject({ alarmId: 'daily', phase: 'ringing', startedAt: tomorrow });
    expect(lastOutput()?.playing).toBe(true);
    expect(alarmFinished).toHaveBeenCalledWith('daily');
  });
});

describe('snoozing', () => {
  it('schedules the snooze, keeps the session, and rings again when the snooze fires', async () => {
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0, ...RINGS_A1 }));
    act(() => value.send({ type: 'snooze' }));

    const until = T0 + 10 * MINUTE;
    expect(session()).toMatchObject({ phase: 'snoozing', numSnooze: 1, snoozeUntil: until });
    expect(platform.scheduleSnooze).toHaveBeenCalledWith(until, RINGS_A1);
    expect(lastOutput()?.playing).toBe(false);

    await advance(10 * MINUTE - 2 * SECOND);
    expect(session().phase).toBe('snoozing');
    act(() => platform.fire({ kind: 'snooze', startedAt: until, ...RINGS_A1 }));
    expect(session()).toMatchObject({ phase: 'ringing', numSnooze: 1, startedAt: until });
    expect(session().playingSince).toBe(until);
    expect(lastOutput()).toEqual({ playing: true, volume: 0.8, vibrate: false });

    await advance(2 * SECOND);
    expect(session()).toMatchObject({ phase: 'ringing', startedAt: until, playingSince: until });
    expect(platform.startRinging).not.toHaveBeenCalled();
  });

  it('rings again on the tick when that comes first, and sends the sound again on the ring', async () => {
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.send({ type: 'snooze' }));
    await advance(10 * MINUTE);
    expect(session()).toMatchObject({ phase: 'ringing', startedAt: T0 + 10 * MINUTE });
    await flush();
    expect(platform.startRinging).not.toHaveBeenCalled();

    act(() => value.send({ type: 'activity' }));
    const calls = platform.updateRinging.mock.calls.length;
    act(() => platform.fire({ kind: 'snooze', startedAt: T0 + 10 * MINUTE + 300 }));
    expect(platform.updateRinging.mock.calls.length).toBe(calls + 1);
    expect(lastOutput()).toEqual({ playing: false, volume: 0.8, vibrate: false });
  });

  it('starts the ring itself when the platform is not ringing after a snooze', async () => {
    await mount();
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    act(() => value.send({ type: 'snooze' }));
    platform.ringing = { ...NOT_RINGING };
    await advance(10 * MINUTE);
    await flush();
    expect(platform.startRinging).toHaveBeenCalledWith({
      volume: 0.8,
      vibrate: false,
      sound: 'classic',
      test: false,
      timeoutMs: 5 * MINUTE,
      source: { alarmId: null, module: 'blubbels' },
    });
  });
});

describe('a test alarm', () => {
  it('rings the default alarm type, can always be stopped, and leaves the real alarm alone', async () => {
    await mount({
      defaultModule: 'movement',
      useVibration: true,
      maxVolumePct: 50,
      alarmTimeoutMin: 2,
    });
    act(() => value.startTest());

    expect(platform.startRinging).toHaveBeenCalledWith({
      volume: 0.5,
      vibrate: true,
      sound: 'classic',
      test: true,
      timeoutMs: 2 * MINUTE,
    });
    expect(session()).toMatchObject({
      module: 'movement',
      alarmId: null,
      test: true,
      phase: 'ringing',
    });

    act(() => value.send({ type: 'snooze' }));
    expect(platform.scheduleSnooze).not.toHaveBeenCalled();
    act(() => value.send({ type: 'stop' }));
    expect(session()).toMatchObject({ phase: 'dismissed', dismissReason: 'test' });
    expect(platform.stopRinging).toHaveBeenCalledTimes(1);
    expect(platform.cancelSnooze).not.toHaveBeenCalled();
    expect(alarmFinished).not.toHaveBeenCalled();
  });

  it('does not start over a ringing alarm, and gives way to a real one', async () => {
    await mount();
    act(() => value.startTest());
    const test = session();
    act(() => value.startTest());
    expect(value.session).toBe(test);
    expect(platform.startRinging).toHaveBeenCalledTimes(1);

    act(() => platform.fire({ kind: 'alarm', startedAt: T0 + 50 }));
    expect(session()).toMatchObject({ test: false, startedAt: T0 + 50 });
  });
});

describe('on launch', () => {
  it('picks up a stored session for the ring in progress, once, keeping its alarm and type', async () => {
    const stored = {
      ...startSession('normal', T0 - MINUTE, { test: false, alarmId: 'a1' }),
      volume: 0.5,
      lastActiveAt: T0,
    };
    await saveSession(stored);
    platform.ringing = {
      ringing: true,
      startedAt: T0 - MINUTE,
      kind: 'alarm',
      test: false,
      ...RINGS_A1,
    };

    await mount();
    expect(value.session).toEqual(stored);
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 - MINUTE, ...RINGS_A1 }));
    expect(value.session).toEqual(stored);
  });

  it("starts a session for a ring it has no record of, with that alarm's type", async () => {
    const wake = alarmWith({ id: 'wake', module: 'normal' });
    platform.ringing = {
      ringing: true,
      startedAt: T0 - SECOND,
      kind: 'alarm',
      test: false,
      alarmId: 'wake',
      module: 'movement',
    };
    await mount({}, [A1, wake]);
    expect(session()).toMatchObject({
      module: 'normal',
      alarmId: 'wake',
      startedAt: T0 - SECOND,
      test: false,
    });
  });

  it('finishes a stored session that a ring of another alarm took over while away', async () => {
    const wake = alarmWith({ id: 'wake', module: 'normal' });
    const ringing = startSession('blubbels', T0 - 10 * MINUTE, { test: false, alarmId: 'a1' });
    await saveSession({
      ...ringing,
      phase: 'snoozing',
      numSnooze: 1,
      playing: false,
      playingSince: null,
      snoozeUntil: T0 + MINUTE,
    });
    platform.ringing = {
      ringing: true,
      startedAt: T0 - SECOND,
      kind: 'alarm',
      test: false,
      alarmId: 'wake',
      module: 'normal',
    };

    await mount({}, [A1, wake]);

    expect(session()).toMatchObject({ alarmId: 'wake', phase: 'ringing' });
    expect(platform.cancelSnooze).toHaveBeenCalled();
    expect(alarmFinished).toHaveBeenCalledWith('a1');
  });

  it('keeps a snooze in progress and schedules it again', async () => {
    const ringing = startSession('normal', T0 - MINUTE, { test: false, alarmId: 'a1' });
    const snoozing: SessionState = {
      ...ringing,
      phase: 'snoozing',
      numSnooze: 1,
      playing: false,
      playingSince: null,
      snoozeUntil: T0 + 5 * MINUTE,
    };
    await saveSession(snoozing);

    await mount();
    expect(value.session).toEqual(snoozing);
    expect(platform.scheduleSnooze).toHaveBeenCalledWith(T0 + 5 * MINUTE, {
      alarmId: 'a1',
      module: 'normal',
    });
  });

  it('drops a finished session', async () => {
    const done: SessionState = {
      ...startSession('normal', T0 - MINUTE, { test: false }),
      phase: 'dismissed',
      dismissReason: 'stopped',
    };
    await saveSession(done);
    await mount();
    expect(value.session).toBeNull();
    await flush();
    expect(await loadSession()).toBeNull();
  });
});

describe('a Movement alarm', () => {
  it('feeds the accelerometer in while it rings and shows how much the phone moves', async () => {
    await mount({ defaultModule: 'movement' });
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    await flush();
    expect(motion.available).toBe(true);
    expect(motionSource.subscribers).toBe(1);

    act(() => motionSource.emit(0, 0, 1000));
    act(() => motionSource.emit(80, 0, 1000));
    expect(motion.level).toBe(80);
    expect(session().volume).toBeCloseTo(0.9);

    act(() => value.send({ type: 'snooze' }));
    expect(motionSource.subscribers).toBe(0);
  });

  it('stops when the charger is plugged in, if the setting says so', async () => {
    await mount({ defaultModule: 'movement', turnOffViaCharger: true });
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    await flush();
    act(() => powerSource.emit(true));
    expect(session()).toMatchObject({ phase: 'dismissed', dismissReason: 'charger' });
    expect(alarmFinished).toHaveBeenCalledWith(null);
  });

  it('ignores the charger when the setting is off', async () => {
    await mount({ defaultModule: 'movement' });
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    await flush();
    act(() => powerSource.emit(true));
    expect(session().phase).toBe('ringing');
  });

  it('can be stopped when there is no motion sensor', async () => {
    motionSource.available = false;
    await mount({ defaultModule: 'movement' });
    act(() => platform.fire({ kind: 'alarm', startedAt: T0 }));
    await flush();
    expect(motion.available).toBe(false);

    act(() => value.send({ type: 'stop' }));
    expect(session()).toMatchObject({ phase: 'dismissed', dismissReason: 'stopped' });
    expect(alarmFinished).toHaveBeenCalledWith(null);
  });
});
