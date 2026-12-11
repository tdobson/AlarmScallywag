/**
 * @fileoverview AppStateProvider with a fake platform and the in-memory AsyncStorage: loading,
 * adding, switching and deleting alarms, persistence, the launch and foreground checks, and
 * permissions.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Text } from 'react-native';
import { FIRST_ALARM_ID } from '@/core/alarm/alarms';
import { startSession } from '@/core/alarm/session';
import { nextTriggerAt } from '@/core/alarm/time';
import { loadAppData, saveAppData, saveSession } from '@/services/storage';
import type { AppStateValue } from '@/types/state.types';
import { AppStateProvider, useAppState } from './AppStateProvider';
import { STALE_ALARM_MS } from './alarm-schedule';
import { appDataWith, type FakePlatform, fakePlatform } from './test-utils';

const NOW = new Date(2026, 2, 10, 6, 0).getTime();
const SEVEN = { hours: 7, minutes: 0 };
const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
const ON_AT_SEVEN = { time: SEVEN, enabled: true, triggerAt: AT_SEVEN };
const RING_AT_SEVEN = {
  alarmId: FIRST_ALARM_ID,
  triggerAt: AT_SEVEN,
  module: 'blubbels',
  repeating: false,
  label: '',
};

let latest: AppStateValue | null = null;
let clock = NOW;
let appStateListeners: ((state: AppStateStatus) => void)[] = [];

function Probe() {
  latest = useAppState();
  return <Text testID="alarm">{latest.data.alarms[0]?.enabled ? 'on' : 'off'}</Text>;
}

function state(): AppStateValue {
  if (latest === null) {
    throw new Error('not rendered yet');
  }
  return latest;
}

async function renderProvider(platform: FakePlatform, saveDelayMs = 5) {
  render(
    <AppStateProvider platform={platform} now={() => clock} saveDelayMs={saveDelayMs}>
      <Probe />
    </AppStateProvider>,
  );
  await screen.findByTestId('alarm');
}

async function goTo(status: AppStateStatus) {
  await act(async () => {
    for (const listener of appStateListeners) {
      listener(status);
    }
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  latest = null;
  clock = NOW;
  appStateListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.push(listener as (state: AppStateStatus) => void);
    return { remove: jest.fn() };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AppStateProvider', () => {
  it('shows a plain background until the data has loaded', async () => {
    render(
      <AppStateProvider platform={fakePlatform()}>
        <Probe />
      </AppStateProvider>,
    );

    expect(screen.getByTestId('app-state-loading')).toBeTruthy();
    expect(await screen.findByTestId('alarm')).toHaveTextContent('off');
  });

  it('configures the platform with the settings on launch and reads the capabilities', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);

    await waitFor(() => expect(state().capabilities).toEqual(platform.capabilities));
    expect(platform.configure).toHaveBeenCalledWith({
      volume: 0.8,
      vibrate: false,
      sound: 'classic',
      timeoutMs: 5 * 60 * 1000,
    });
  });

  it('switching on schedules the next 07:00 after configuring, and saves it', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);

    act(() => state().actions.setAlarmEnabled(FIRST_ALARM_ID, true));

    expect(screen.getByTestId('alarm')).toHaveTextContent('on');
    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([RING_AT_SEVEN]));
    expect(platform.calls.slice(-2)).toEqual(['configure', 'schedule']);
    expect(nextTriggerAt(SEVEN, new Date(NOW))).toBe(AT_SEVEN);
    await waitFor(async () => {
      const saved = await loadAppData();
      expect(saved.alarms[0]).toMatchObject({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN });
      expect(saved.history.used).toEqual({ '07:00': 1 });
    });
  });

  it('switching off hands over an empty schedule and saves', async () => {
    await saveAppData(
      appDataWith(ON_AT_SEVEN, { history: { used: { '07:00': 1 }, favorites: [] } }),
    );
    const platform = fakePlatform();
    await renderProvider(platform);

    act(() => state().actions.setAlarmEnabled(FIRST_ALARM_ID, false));

    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([]));
    await waitFor(async () => {
      const saved = await loadAppData();
      expect(saved.alarms[0]?.enabled).toBe(false);
      expect(saved.history.used).toEqual({});
    });
  });

  it('adds an alarm with a fresh id, schedules both, and deletes one', async () => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    const platform = fakePlatform();
    await renderProvider(platform);
    let id = '';

    act(() => {
      id = state().actions.addAlarm({ time: { hours: 6, minutes: 30 }, module: 'normal' });
    });

    expect(id).not.toBe('');
    expect(id).not.toBe(FIRST_ALARM_ID);
    expect(state().data.alarms.map((alarm) => alarm.id)).toEqual([FIRST_ALARM_ID, id]);
    const atHalfSix = new Date(2026, 2, 10, 6, 30).getTime();
    await waitFor(() =>
      expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([
        { alarmId: id, triggerAt: atHalfSix, module: 'normal', repeating: false, label: '' },
        RING_AT_SEVEN,
      ]),
    );

    act(() => state().actions.deleteAlarm(FIRST_ALARM_ID));

    expect(state().data.alarms.map((alarm) => alarm.id)).toEqual([id]);
    await waitFor(() =>
      expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([
        expect.objectContaining({ alarmId: id }),
      ]),
    );
  });

  it('hands the saved alarms to the platform again on launch', async () => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    const platform = fakePlatform();
    await renderProvider(platform);

    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenCalledWith([RING_AT_SEVEN]));
  });

  it('leaves the platform alone while the saved data cannot be read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(AsyncStorage, 'multiGet').mockRejectedValueOnce(new Error('locked'));
    const platform = fakePlatform();
    await renderProvider(platform);
    await waitFor(() => expect(state().capabilities).not.toBeNull());
    await goTo('active');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(platform.configure).not.toHaveBeenCalled();
    expect(platform.scheduleAlarms).not.toHaveBeenCalled();

    act(() => state().actions.setAlarmEnabled(FIRST_ALARM_ID, true));
    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenCalledTimes(1));
    warn.mockRestore();
  });

  it('switches off a one-shot alarm found well in the past on return', async () => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    const platform = fakePlatform();
    await renderProvider(platform);
    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenCalled());

    clock = AT_SEVEN + STALE_ALARM_MS + 60_000;
    await goTo('active');

    await waitFor(() => expect(screen.getByTestId('alarm')).toHaveTextContent('off'));
    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([]));
  });

  it.each([
    ['its own', FIRST_ALARM_ID],
    ['an older session that names no', undefined],
  ])('keeps the alarm on while %s ring is unfinished (snoozing)', async (_, alarmId) => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    await saveSession({
      ...startSession('blubbels', AT_SEVEN, { test: false, alarmId }),
      phase: 'snoozing',
      snoozeUntil: AT_SEVEN + 30 * 60_000,
    });
    const platform = fakePlatform();
    clock = AT_SEVEN + STALE_ALARM_MS + 60_000;
    await renderProvider(platform);

    await goTo('active');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(screen.getByTestId('alarm')).toHaveTextContent('on');
  });

  it('a snooze of another alarm does not keep a stale one on', async () => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    await saveSession({
      ...startSession('blubbels', AT_SEVEN, { test: false, alarmId: 'other' }),
      phase: 'snoozing',
      snoozeUntil: AT_SEVEN + 30 * 60_000,
    });
    clock = AT_SEVEN + STALE_ALARM_MS + 60_000;
    await renderProvider(fakePlatform());

    await waitFor(() => expect(screen.getByTestId('alarm')).toHaveTextContent('off'));
  });

  it('alarmFinished turns the alarm off after it rang', async () => {
    await saveAppData(appDataWith(ON_AT_SEVEN));
    const platform = fakePlatform();
    await renderProvider(platform);

    clock = AT_SEVEN + 2 * 60_000;
    act(() => state().actions.alarmFinished(FIRST_ALARM_ID));

    expect(screen.getByTestId('alarm')).toHaveTextContent('off');
    await waitFor(() => expect(platform.scheduleAlarms).toHaveBeenLastCalledWith([]));
  });

  it('records the best Blubbels score and says when it is new', async () => {
    await renderProvider(fakePlatform());
    let first = false;
    let second = true;

    act(() => {
      first = state().actions.recordBlubbelsScore(510);
      second = state().actions.recordBlubbelsScore(400);
    });

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(state().data.blubbelsHighScore).toBe(510);
  });

  it('updateSettings sanitises and re-configures', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);

    act(() => state().actions.updateSettings({ maxVolumePct: 40, useVibration: true }));

    expect(state().data.settings.maxVolumePct).toBe(40);
    await waitFor(() =>
      expect(platform.configure).toHaveBeenLastCalledWith({
        volume: 0.4,
        vibrate: true,
        sound: 'classic',
        timeoutMs: 5 * 60 * 1000,
      }),
    );
  });

  it('requestPermissions asks the platform and refreshes the capabilities', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);
    await waitFor(() => expect(state().capabilities?.notifications).toBe(false));

    await act(() => state().requestPermissions());

    expect(platform.requestPermissions).toHaveBeenCalled();
    expect(state().capabilities?.notifications).toBe(true);
  });

  it('openPlatformSettings opens the page and refreshes', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);
    const before = platform.getCapabilities.mock.calls.length;

    await act(() => state().openPlatformSettings('exactAlarm'));

    expect(platform.openSettings).toHaveBeenCalledWith('exactAlarm');
    expect(platform.getCapabilities.mock.calls.length).toBeGreaterThan(before);
  });

  it('writes a waiting save at once when the app goes to the background', async () => {
    await renderProvider(fakePlatform(), 60_000);

    act(() => state().actions.addFavorite({ hours: 6, minutes: 45 }));
    expect((await loadAppData()).history.favorites).toEqual([]);
    await goTo('background');

    await waitFor(async () => expect((await loadAppData()).history.favorites).toEqual(['06:45']));
  });
});
