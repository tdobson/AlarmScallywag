/**
 * @fileoverview Settings: the default alarm type, snooze, sound, volume, vibration, clearing the
 * history and permissions.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { useAppState } from '@/state/AppStateProvider';
import SettingsScreen from './SettingsScreen';
import { ALL_GRANTED, type FakeAppStateOptions, fakeAppState, renderScreen } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

function setup(options: FakeAppStateOptions = {}) {
  const state = fakeAppState(options);
  jest.mocked(useAppState).mockReturnValue(state);
  renderScreen('Settings', SettingsScreen);
  return state;
}

describe('SettingsScreen', () => {
  it('shows the default alarm type and opens Alarm type to change it', () => {
    setup({ data: { settings: { ...DEFAULT_SETTINGS, defaultModule: 'movement' } } });
    expect(screen.getByText(/^Movement\. New alarms start with it/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('default-alarm-type'));
    expect(screen.getByText('AlarmType placeholder')).toBeOnTheScreen();
  });

  it('changes the snooze time and the number of snoozes', () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('snooze-time-plus'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ snoozeTimeMin: 11 });
    fireEvent.press(screen.getByTestId('snooze-max-minus'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ numSnoozeMax: 0 });
  });

  it('changes the volume in steps of 5 and turns vibration on', () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('volume-plus'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ maxVolumePct: 85 });
    fireEvent.press(screen.getByTestId('vibration'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ useVibration: true });
  });

  it("picks the phone's alarm tone on Android", () => {
    const state = setup({ kind: 'android' });
    fireEvent.press(screen.getByText("Phone's alarm tone"));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ sound: 'system' });
  });

  it("offers the phone's alarm tone only on Android", () => {
    setup({ kind: 'web' });
    expect(screen.getByText("Phone's alarm tone (Android only)")).toBeOnTheScreen();
  });

  it('asks before clearing the history, and Cancel keeps it', async () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('clear-history'));
    expect(
      await screen.findByText(/Do you really want to remove all history entries/),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('clear-history-cancel'));
    expect(state.actions.clearHistory).not.toHaveBeenCalled();
  });

  it('clears the history when confirmed', async () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('clear-history'));
    fireEvent.press(await screen.findByTestId('clear-history-confirm'));
    expect(state.actions.clearHistory).toHaveBeenCalledTimes(1);
  });

  it('opens the Android settings page for each permission', () => {
    const state = setup({ kind: 'android', capabilities: { ...ALL_GRANTED, exactAlarms: false } });
    expect(screen.getByTestId('permission-exactAlarms-status')).toHaveTextContent('Off');
    expect(screen.getByTestId('permission-notifications-status')).toHaveTextContent('Allowed');
    fireEvent.press(screen.getByTestId('permission-exactAlarms'));
    expect(state.openPlatformSettings).toHaveBeenCalledWith('exactAlarm');
    fireEvent.press(screen.getByTestId('permission-fullScreenIntent'));
    expect(state.openPlatformSettings).toHaveBeenCalledWith('fullScreenIntent');
    fireEvent.press(screen.getByTestId('permission-app'));
    expect(state.openPlatformSettings).toHaveBeenCalledWith('app');
  });

  it('asks for notifications on the web', () => {
    const state = setup({
      kind: 'web',
      capabilities: { ...ALL_GRANTED, backgroundAlarms: false, notifications: false },
    });
    fireEvent.press(screen.getByTestId('permission-notifications'));
    expect(state.requestPermissions).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Alarms with the tab closed')).toBeOnTheScreen();
    expect(screen.getByTestId('permission-notifications-status')).toHaveTextContent('Off');
    // Nothing the user can do about it, so it is not shown as a red "Off".
    expect(screen.getByTestId('permission-backgroundAlarms-status')).toHaveTextContent(
      'Not in browsers',
    );
  });

  it('has no permissions section where none are needed', () => {
    setup({ kind: 'fallback' });
    expect(screen.queryByText('Permissions')).toBeNull();
  });
});
