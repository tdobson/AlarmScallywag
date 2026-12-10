/**
 * @fileoverview AppStateProvider with a fake platform and the in-memory AsyncStorage: loading,
 * switching the alarm, persistence, the launch and foreground checks, and permissions.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Text } from 'react-native';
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

let latest: AppStateValue | null = null;
let clock = NOW;
let appStateListeners: ((state: AppStateStatus) => void)[] = [];

function Probe() {
  latest = useAppState();
  return <Text testID="alarm">{latest.data.alarm.enabled ? 'on' : 'off'}</Text>;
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
      sound: 'scallywag',
      timeoutMs: 5 * 60 * 1000,
    });
  });

  it('switching on schedules the next 07:00 after configuring, and saves it', async () => {
    const platform = fakePlatform();
    await renderProvider(platform);

    act(() => state().actions.setAlarmEnabled(true));

    expect(screen.getByTestId('alarm')).toHaveTextContent('on');
    await waitFor(() => expect(platform.scheduleAlarm).toHaveBeenCalledWith(AT_SEVEN, 'alarm'));
    expect(platform.calls.slice(-2)).toEqual(['configure', 'schedule']);
    expect(nextTriggerAt(SEVEN, new Date(NOW))).toBe(AT_SEVEN);
    await waitFor(async () => {
      const saved = await loadAppData();
      expect(saved.alarm).toEqual({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN });
      expect(saved.history.used).toEqual({ '07:00': 1 });
    });
  });

  it('switching off cancels and saves', async () => {
    await saveAppData(
      appDataWith(
        { time: SEVEN, enabled: true, triggerAt: AT_SEVEN },
        { history: { used: { '07:00': 1 }, favorites: [] } },
      ),
    );
    const platform = fakePlatform();
    await renderProvider(platform);

    act(() => state().actions.setAlarmEnabled(false));

    await waitFor(() => expect(platform.cancelAlarm).toHaveBeenCalledTimes(1));
    await waitFor(async () => {
      const saved = await loadAppData();
      expect(saved.alarm.enabled).toBe(false);
      expect(saved.history.used).toEqual({});
    });
  });

  it('hands a saved future alarm to the platform again on launch', async () => {
    await saveAppData(appDataWith({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN }));
    const platform = fakePlatform();
    await renderProvider(platform);

    await waitFor(() => expect(platform.scheduleAlarm).toHaveBeenCalledWith(AT_SEVEN, 'alarm'));
  });

  it('switches off a one-shot alarm found well in the past on return, without cancelling', async () => {
    await saveAppData(appDataWith({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN }));
    const platform = fakePlatform();
    await renderProvider(platform);
    await waitFor(() => expect(platform.scheduleAlarm).toHaveBeenCalled());

    clock = AT_SEVEN + STALE_ALARM_MS + 60_000;
    await goTo('active');

    await waitFor(() => expect(screen.getByTestId('alarm')).toHaveTextContent('off'));
    expect(platform.cancelAlarm).not.toHaveBeenCalled();
  });

  it('keeps the alarm on while a ring is unfinished (snoozing)', async () => {
    await saveAppData(appDataWith({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN }));
    await saveSession({
      ...startSession('blubbels', AT_SEVEN, { test: false }),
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

  it('alarmFinished turns the alarm off after it rang', async () => {
    await saveAppData(appDataWith({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN }));
    const platform = fakePlatform();
    await renderProvider(platform);

    clock = AT_SEVEN + 2 * 60_000;
    act(() => state().actions.alarmFinished());

    expect(screen.getByTestId('alarm')).toHaveTextContent('off');
    await waitFor(() => expect(platform.cancelAlarm).toHaveBeenCalled());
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
        sound: 'scallywag',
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
