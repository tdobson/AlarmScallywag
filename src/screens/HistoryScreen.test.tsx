/**
 * @fileoverview Previous times: favourites and frequent times, picking one for the alarm being
 * edited (or for a new alarm when no editor is open), removing one, and adding the editor's time
 * to the favourites.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmHistory, AlarmTime } from '@/types/alarm.types';
import HistoryScreen from './HistoryScreen';
import { fakeAppState, renderScreen } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

const HISTORY: AlarmHistory = {
  used: { '06:45': 5, '07:30': 2, '08:00': 1 },
  favorites: ['06:45'],
};

interface SetupOptions {
  history?: AlarmHistory;
  /** The time of the alarm open in the editor; null: no editor open. */
  time?: AlarmTime | null;
}

function setup({ history = HISTORY, time = { hours: 7, minutes: 30 } }: SetupOptions = {}) {
  const state = fakeAppState({ data: { history } });
  jest.mocked(useAppState).mockReturnValue(state);
  const draft =
    time === null
      ? null
      : { alarmId: 'a1', time, repeatDays: [], module: 'blubbels' as const, label: '' };
  renderScreen('History', HistoryScreen, {
    below: time === null ? ['Home'] : ['Home', 'AlarmEditor'],
    draft,
  });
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

  it('puts a time on the alarm being edited and goes back to the editor', () => {
    const state = setup();
    fireEvent.press(screen.getByTestId('history-used-08:00'));
    expect(screen.getByText('AlarmEditor placeholder')).toBeOnTheScreen();
    expect(screen.getByTestId('placeholder-draft')).toHaveTextContent('Draft 08:00 blubbels');
    expect(state.actions.addAlarm).not.toHaveBeenCalled();
    expect(state.actions.setAlarmFromHistory).not.toHaveBeenCalled();
  });

  it('adds an alarm at the time when no alarm is being edited', () => {
    const state = setup({ time: null });
    fireEvent.press(screen.getByTestId('history-used-08:00'));
    expect(state.actions.addAlarm).toHaveBeenCalledWith({
      time: { hours: 8, minutes: 0 },
      enabled: true,
    });
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('removes a time from its own list after a long press', async () => {
    const state = setup();
    fireEvent(screen.getByTestId('history-favorites-06:45'), 'longPress');
    fireEvent.press(await screen.findByTestId('history-favorites-06:45-remove'));
    expect(state.actions.removeHistoryItem).toHaveBeenCalledWith('favorites', '06:45');
    expect(screen.getByTestId('history-screen')).toBeOnTheScreen();
  });

  it("adds the editor's time to the favourites", () => {
    const state = setup();
    fireEvent.press(screen.getByText('Add 07:30 to favourites'));
    expect(state.actions.addFavorite).toHaveBeenCalledWith({ hours: 7, minutes: 30 });
  });

  it('hides the add button when the time is already a favourite, or no editor is open', () => {
    setup({ time: { hours: 6, minutes: 45 } });
    expect(screen.queryByTestId('add-favourite')).toBeNull();
    screen.unmount();
    setup({ time: null });
    expect(screen.queryByTestId('add-favourite')).toBeNull();
  });

  it('says when the lists are empty', () => {
    setup({ history: { used: {}, favorites: [] } });
    expect(screen.getByText('No favourites yet.')).toBeOnTheScreen();
    expect(screen.getByText('Alarm times you set show up here.')).toBeOnTheScreen();
  });
});
