/**
 * @fileoverview The alarm type page: choosing the type of the alarm being edited (or the default
 * type when no editor is open), each type's settings (rows that open a number dialog, switches),
 * the live accelerometer value for Movement, and the shared timeout.
 */
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { getMotionSource } from '@/services/motion';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmModuleId, AlarmSettings } from '@/types/alarm.types';
import AlarmTypeScreen from './AlarmTypeScreen';
import { fakeAppState, renderScreen, stepNumberSetting, testNavigation } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
jest.mock('@/services/motion', () => ({ getMotionSource: jest.fn() }));

type MotionListener = (x: number, y: number, z: number) => void;

function fakeMotion(available = true) {
  const listeners: MotionListener[] = [];
  const unsubscribe = jest.fn();
  jest.mocked(getMotionSource).mockReturnValue({
    isAvailable: () => Promise.resolve(available),
    subscribe: (_interval, listener) => {
      listeners.push(listener);
      return unsubscribe;
    },
  });
  return {
    unsubscribe,
    emit: (x: number, y: number, z: number) =>
      act(() => {
        for (const listener of listeners) {
          listener(x, y, z);
        }
      }),
  };
}

interface SetupOptions extends Partial<AlarmSettings> {
  /** The type of the alarm open in the editor; null: opened without an editor (from Settings). */
  module?: AlarmModuleId | null;
}

function setup({ module = 'blubbels', ...settings }: SetupOptions = {}) {
  const state = fakeAppState({ data: { settings: { ...DEFAULT_SETTINGS, ...settings } } });
  jest.mocked(useAppState).mockReturnValue(state);
  const draft =
    module === null
      ? null
      : { alarmId: 'a1', time: { hours: 7, minutes: 0 }, repeatDays: [], module, label: '' };
  const view = renderScreen('AlarmType', AlarmTypeScreen, { below: ['AlarmEditor'], draft });
  return { state, view };
}

describe('AlarmTypeScreen', () => {
  it('lists every alarm type with its description and marks the chosen one', () => {
    setup();
    expect(screen.getByText('Normal')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('module-blubbels')).getByText('Bubble game'),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Blubbels or Plop, picked at random/)).toBeOnTheScreen();
    expect(screen.getByTestId('module-blubbels')).toBeChecked();
    expect(screen.getByTestId('module-movement')).not.toBeChecked();
  });

  it('chooses the type of the alarm being edited, kept in the draft until Save', () => {
    const { state } = setup();
    expect(testNavigation.getCurrentOptions()).toMatchObject({ title: 'Alarm type' });
    expect(screen.queryByTestId('type-note')).toBeNull();

    fireEvent.press(screen.getByTestId('module-normal'));

    expect(screen.getByTestId('module-normal')).toBeChecked();
    expect(state.actions.updateAlarm).not.toHaveBeenCalled();
    expect(state.actions.updateSettings).not.toHaveBeenCalled();
    act(() => testNavigation.goBack());
    expect(screen.getByTestId('placeholder-draft')).toHaveTextContent('Draft 07:00 normal');
  });

  it('chooses the default type when no alarm is being edited', () => {
    const { state } = setup({ module: null, defaultModule: 'normal' });
    expect(testNavigation.getCurrentOptions()).toMatchObject({ title: 'Default alarm type' });
    expect(screen.getByTestId('type-note')).toHaveTextContent(
      'New alarms start with this type, and Test alarm plays it.',
    );
    expect(screen.getByTestId('module-normal')).toBeChecked();

    fireEvent.press(screen.getByTestId('module-blubbels'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ defaultModule: 'blubbels' });
  });

  it("marks the alarm's own type, not the default", async () => {
    fakeMotion();
    setup({ module: 'movement', defaultModule: 'normal' });
    expect(await screen.findByText(/Current value/)).toBeOnTheScreen();
    expect(screen.getByTestId('module-movement')).toBeChecked();
    expect(screen.getByTestId('module-normal')).not.toBeChecked();
  });

  it('says that the settings of the type apply to every alarm', () => {
    setup();
    expect(screen.getByText('Bubble game settings')).toBeOnTheScreen();
    expect(screen.getByTestId('shared-note')).toHaveTextContent('These apply to every alarm.');
  });

  it('shows the Blubbels score and the inactivity timeout with their units', () => {
    setup();
    expect(
      within(screen.getByTestId('blubbels-threshold')).getByText('500 points'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('inactivity-timeout')).getByText('4 seconds'),
    ).toBeOnTheScreen();
  });

  it('sets the Blubbels score and the inactivity timeout in their dialogs', async () => {
    const { state } = setup();
    await stepNumberSetting('blubbels-threshold', 'plus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ blubbelsThreshold: 510 });
    await stepNumberSetting('inactivity-timeout', 'minus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ inactivityTimeoutSec: 3 });
  });

  it('explains a setting in its dialog', async () => {
    setup();
    fireEvent.press(screen.getByTestId('inactivity-timeout'));
    expect(await screen.findByText(/Every move pauses the alarm/)).toBeOnTheScreen();
    expect(screen.getByTestId('inactivity-timeout-dialog-hint')).toHaveTextContent('From 0 to 99');
  });

  it('switches the games on and off, but always keeps one', () => {
    const { state } = setup();
    expect(screen.getByTestId('game-blubbels')).toBeChecked();
    expect(screen.getByTestId('game-plop')).toBeChecked();

    fireEvent.press(screen.getByTestId('game-plop'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ games: ['blubbels'] });
  });

  it('will not switch off the only game left, and says why', async () => {
    const { state } = setup({ games: ['plop'] });
    expect(screen.getByTestId('game-blubbels')).not.toBeChecked();

    fireEvent.press(screen.getByTestId('game-plop'));
    expect(state.actions.updateSettings).not.toHaveBeenCalled();
    expect(await screen.findByText('One game always stays on.')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('game-blubbels'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ games: ['blubbels', 'plop'] });
  });

  it('has nothing extra to set for Normal', () => {
    setup({ module: 'normal' });
    expect(screen.getByText(/Nothing to set up/)).toBeOnTheScreen();
    expect(screen.queryByTestId('blubbels-threshold')).toBeNull();
  });

  it('sets the shared timeout for every type', async () => {
    const { state } = setup({ module: 'normal' });
    expect(within(screen.getByTestId('alarm-timeout')).getByText('5 minutes')).toBeOnTheScreen();
    await stepNumberSetting('alarm-timeout', 'plus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ alarmTimeoutMin: 6 });
  });

  it('shows the live accelerometer value for Movement, orange over the threshold', async () => {
    const motion = fakeMotion();
    const { state, view } = setup({ module: 'movement', movementThreshold: 50 });
    expect(await screen.findByText('Current value: move the phone to see it')).toBeOnTheScreen();
    motion.emit(0, 0, 1000);
    motion.emit(10, 0, 1000);
    expect(screen.getByText('Current value: 10')).not.toHaveStyle({ color: '#ff8000' });
    motion.emit(10, 80, 1000);
    expect(screen.getByText('Current value: 80')).toHaveStyle({ color: '#ff8000' });

    fireEvent.press(screen.getByTestId('charger-stops'));
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ turnOffViaCharger: true });

    fireEvent.press(screen.getByTestId('movement-threshold'));
    expect(await screen.findByTestId('motion-readout-dialog')).toHaveTextContent(
      'Current value: 80',
    );
    await stepNumberSetting('movement-threshold', 'plus');
    expect(state.actions.updateSettings).toHaveBeenCalledWith({ movementThreshold: 60 });

    view.unmount();
    expect(motion.unsubscribe).toHaveBeenCalled();
  });

  it('says so when there is no motion sensor', async () => {
    fakeMotion(false);
    setup({ module: 'movement' });
    expect(await screen.findByText(/No motion sensor here/)).toBeOnTheScreen();
  });
});
