/**
 * @fileoverview Settings: the default alarm type, snooze, sound, volume, vibration, clearing the
 * history and permissions, as Material list rows (numbers and the sound open dialogs).
 */
import { fireEvent, screen, within } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { useAppState } from '@/state/AppStateProvider';
import SettingsScreen from './SettingsScreen';
import {
  ALL_GRANTED,
  type FakeAppStateOptions,
  fakeAppState,
  renderScreen,
  stepNumberSetting,
} from './test-utils';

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
    const row = screen.getByRole('button', { name: /Default alarm type/ });
    expect(within(row).getByText('Movement')).toBeOnTheScreen();
    fireEvent.press(row);
    expect(screen.getByText('AlarmType placeholder')).toBeOnTheScreen();
  });

  it('shows each number with its unit', () => {
    setup();
    expect(within(screen.getByTestId('snooze-time')).getByText('10 minutes')).toBeOnTheScreen();
    expect(within(screen.getByTestId('snooze-max')).getByText('1 snooze')).toBeOnTheScreen();
    expect(within(screen.getByTestId('volume')).getByText('80%')).toBeOnTheScreen();
  });

  it('changes the snooze time and the number of snoozes in their dialogs', async () => {
    const state = setup();
    await stepNumberSetting('snooze-time', 'plus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ snoozeTimeMin: 11 });
    await stepNumberSetting('snooze-max', 'minus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ numSnoozeMax: 0 });
  });

  it('says when snooze is off', () => {
    setup({ data: { settings: { ...DEFAULT_SETTINGS, numSnoozeMax: 0 } } });
    expect(within(screen.getByTestId('snooze-max')).getByText('Snooze off')).toBeOnTheScreen();
  });

  it('changes the volume in steps of 5', async () => {
    const state = setup();
    await stepNumberSetting('volume', 'plus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ maxVolumePct: 85 });
  });

  it('takes any typed volume in the range', async () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('volume'));
    fireEvent.changeText(await screen.findByTestId('volume-dialog-input'), '63');
    fireEvent.press(screen.getByTestId('volume-dialog-ok'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ maxVolumePct: 63 });
  });

  it('turns vibration on from its switch row', () => {
    const state = setup();
    const row = screen.getByRole('switch', { name: /Vibration/ });
    expect(row).not.toBeChecked();
    fireEvent.press(row);
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ useVibration: true });
  });

  it("picks the phone's alarm tone on Android, in the sound dialog", async () => {
    const state = setup({ kind: 'android' });
    expect(within(screen.getByTestId('sound')).getByText('Classic alarm')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('sound'));
    expect(await screen.findByTestId('sound-classic')).toBeChecked();
    fireEvent.press(screen.getByTestId('sound-system'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ sound: 'system' });
  });

  it("offers the phone's alarm tone only on Android", async () => {
    const state = setup({ kind: 'web' });
    fireEvent.press(screen.getByTestId('sound'));
    expect(await screen.findByTestId('sound-system')).toBeDisabled();
    expect(screen.getByText('Only on Android')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('sound-system'));
    expect(state.actions.updateSettings).not.toHaveBeenCalled();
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
