/**
 * @fileoverview Previous times: favourites and frequent times as list rows, picking one for the
 * alarm being edited (or switching on a one-shot alarm at that time when no editor is open), the
 * star, removing one from its menu or a long press, and adding the editor's time to the
 * favourites.
 */
import { fireEvent, screen, within } from '@testing-library/react-native';
import { useCalendars } from 'expo-localization';
import { alarmWith } from '@/core/alarm/test-utils';
import { useAppState } from '@/state/AppStateProvider';
import type { Alarm, AlarmHistory, AlarmTime } from '@/types/alarm.types';
import HistoryScreen from './HistoryScreen';
import { fakeAppState, localeCalendar, renderScreen } from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
jest.mock('expo-localization', () => ({ useCalendars: jest.fn() }));

beforeEach(() => {
  jest.mocked(useCalendars).mockReturnValue(localeCalendar(true));
});

const HISTORY: AlarmHistory = {
  used: { '06:45': 5, '07:30': 2, '08:00': 1 },
  favorites: ['06:45'],
};

interface SetupOptions {
  history?: AlarmHistory;
  /** The time of the alarm open in the editor; null: no editor open. */
  time?: AlarmTime | null;
  alarms?: Alarm[];
}

function setup({
  history = HISTORY,
  time = { hours: 7, minutes: 30 },
  alarms = [alarmWith({ id: 'alarm-1', enabled: false })],
}: SetupOptions = {}) {
  const state = fakeAppState({ data: { history, alarms } });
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
  it('lists favourites and frequently used times, with how often each was used', () => {
    setup();
    expect(screen.getByText('Favourites')).toBeOnTheScreen();
    expect(screen.getByText('Frequently used')).toBeOnTheScreen();
    expect(screen.getByTestId('history-favorites-06:45')).toBeOnTheScreen();
    expect(screen.getByTestId('history-used-06:45')).toBeOnTheScreen();
    expect(screen.getByTestId('history-used-07:30')).toHaveTextContent(/07:30.*Used 2 times/);
    expect(screen.getByTestId('history-used-08:00')).toHaveTextContent(/08:00.*Used once/);
    expect(screen.getByTestId('history-help')).toHaveTextContent(
      'Tap a time to use it for this alarm.',
    );
  });

  it('writes the times as the phone does', () => {
    jest.mocked(useCalendars).mockReturnValue(localeCalendar(false));
    setup();
    expect(screen.getByTestId('history-used-08:00')).toHaveTextContent(/8:00 AM/);
    expect(screen.getByText('Add 7:30 AM to favourites')).toBeOnTheScreen();
  });

  it('rows are buttons that say what a tap does', () => {
    setup();
    const row = screen.getByRole('button', { name: /^08:00/ });
    expect(row).toHaveProp('accessibilityHint', 'Sets this alarm to this time');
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
    expect(screen.getByTestId('history-help')).toHaveTextContent(
      'Tap a time to switch on an alarm at that time.',
    );
    fireEvent.press(screen.getByTestId('history-used-08:00'));
    expect(state.actions.addAlarm).toHaveBeenCalledWith({
      time: { hours: 8, minutes: 0 },
      enabled: true,
    });
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('switches on the alarm already set for the time, rather than adding another', () => {
    const alarms = [
      alarmWith({ id: 'early', time: { hours: 6, minutes: 45 }, enabled: false }),
      alarmWith({ id: 'later', time: { hours: 7, minutes: 30 }, enabled: true }),
    ];
    const state = setup({ time: null, alarms });
    fireEvent.press(screen.getByTestId('history-used-06:45'));
    expect(state.actions.setAlarmEnabled).toHaveBeenCalledWith('early', true);
    expect(state.actions.addAlarm).not.toHaveBeenCalled();
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('leaves an alarm that is already on as it is', () => {
    const alarms = [alarmWith({ id: 'on', time: { hours: 7, minutes: 30 }, enabled: true })];
    const state = setup({ time: null, alarms });
    fireEvent.press(screen.getByTestId('history-used-07:30'));
    expect(state.actions.setAlarmEnabled).not.toHaveBeenCalled();
    expect(state.actions.addAlarm).not.toHaveBeenCalled();
  });

  it('adds a one-shot alarm when the alarm at that time repeats', () => {
    const saturdays = alarmWith({
      id: 'sat',
      time: { hours: 7, minutes: 30 },
      enabled: true,
      repeatDays: [6],
    });
    const state = setup({ time: null, alarms: [saturdays] });
    fireEvent.press(screen.getByTestId('history-used-07:30'));
    expect(state.actions.addAlarm).toHaveBeenCalledWith({
      time: { hours: 7, minutes: 30 },
      enabled: true,
    });
    expect(state.actions.setAlarmEnabled).not.toHaveBeenCalled();
  });

  it('removes a time from its own list after a long press', async () => {
    const state = setup();
    fireEvent(screen.getByTestId('history-favorites-06:45'), 'longPress');
    fireEvent.press(await screen.findByTestId('history-favorites-06:45-remove'));
    expect(state.actions.removeHistoryItem).toHaveBeenCalledWith('favorites', '06:45');
    expect(screen.getByTestId('history-screen')).toBeOnTheScreen();
  });

  it('removes a time from the menu at the end of its row', async () => {
    const state = setup();
    fireEvent.press(screen.getByRole('button', { name: 'More options for 07:30' }));
    fireEvent.press(await screen.findByTestId('history-used-07:30-remove'));
    expect(state.actions.removeHistoryItem).toHaveBeenCalledWith('used', '07:30');
  });

  it('stars a time to make it a favourite, and unstars a favourite', () => {
    const state = setup();
    const used = within(screen.getByTestId('history-screen'));
    fireEvent.press(used.getByRole('button', { name: 'Add 08:00 to favourites' }));
    expect(state.actions.addFavorite).toHaveBeenCalledWith({ hours: 8, minutes: 0 });
    fireEvent.press(screen.getByTestId('history-used-06:45-star'));
    expect(state.actions.removeHistoryItem).toHaveBeenCalledWith('favorites', '06:45');
    expect(screen.getAllByRole('button', { name: 'Remove 06:45 from favourites' })).toHaveLength(2);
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
    expect(
      screen.getByText('No favourites yet. Tap the star by a time to add it.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Alarm times you set show up here.')).toBeOnTheScreen();
  });
});
