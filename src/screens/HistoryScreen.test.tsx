/**
 * @fileoverview Previous alarms: favourites and frequent times, picking one, removing one, and
 * adding the current alarm time to the favourites.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { FIRST_ALARM_ID } from '@/core/alarm/alarms';
import { alarmWith } from '@/core/alarm/test-utils';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmHistory } from '@/types/alarm.types';
import HistoryScreen from './HistoryScreen';
import { fakeAppState, renderScreen } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

const HISTORY: AlarmHistory = {
  used: { '06:45': 5, '07:30': 2, '08:00': 1 },
  favorites: ['06:45'],
};

function setup(history: AlarmHistory = HISTORY, time = { hours: 7, minutes: 30 }) {
  const state = fakeAppState({
    data: { history, alarms: [alarmWith({ id: FIRST_ALARM_ID, time, enabled: false })] },
  });
  jest.mocked(useAppState).mockReturnValue(state);
  renderScreen('History', HistoryScreen);
  return state;
}

describe('HistoryScreen', () => {
  it('lists favourites and frequently used times', () => {
    setup();
    expect(screen.getByTestId('history-favorites-06:45')).toBeOnTheScreen();
    expect(screen.getByTestId('history-used-06:45')).toBeOnTheScreen();
    expect(screen.getByTestId('history-used-07:30')).toBeOnTheScreen();
    expect(screen.getByTestId('history-used-08:00')).toBeOnTheScreen();
  });

  it('sets the alarm from a time and goes back home', () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('history-used-08:00'));
    expect(state.actions.setAlarmFromHistory).toHaveBeenCalledWith(FIRST_ALARM_ID, {
      hours: 8,
      minutes: 0,
    });
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('removes a time from its own list after a long press', async () => {
    const state = setup();
    fireEvent(screen.getByTestId('history-favorites-06:45'), 'longPress');
    fireEvent.press(await screen.findByTestId('history-favorites-06:45-remove'));
    expect(state.actions.removeHistoryItem).toHaveBeenCalledWith('favorites', '06:45');
    expect(state.actions.setAlarmFromHistory).not.toHaveBeenCalled();
  });

  it('adds the current alarm time to the favourites', () => {
    const state = setup();
    fireEvent.press(screen.getByText('Add 07:30 to favourites'));
    expect(state.actions.addFavorite).toHaveBeenCalledWith({ hours: 7, minutes: 30 });
  });

  it('hides the add button when the time is already a favourite', () => {
    setup(HISTORY, { hours: 6, minutes: 45 });
    expect(screen.queryByTestId('add-favourite')).toBeNull();
  });

  it('says when the lists are empty', () => {
    setup({ used: {}, favorites: [] });
    expect(screen.getByText('No favourites yet.')).toBeOnTheScreen();
    expect(screen.getByText('Alarm times you set show up here.')).toBeOnTheScreen();
  });
});
