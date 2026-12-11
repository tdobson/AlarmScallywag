/**
 * @fileoverview Home: the header about the next alarm, the alarm cards (their text, their
 * switches, opening and deleting them), the + button, the overflow menu and the strip that says
 * what stops the alarms.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useCalendars } from 'expo-localization';
import { APP_NAME } from '@/constants/brand';
import { alarmWith } from '@/core/alarm/test-utils';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import HomeScreen from './HomeScreen';
import { resetDismissedHints } from './home/use-dismissed-hints';
import {
  ALL_GRANTED,
  type FakeAppStateOptions,
  fakeAppState,
  fakeSession,
  fixDate,
  localeCalendar,
  renderScreen,
} from './test-utils';

jest.mock('expo-localization', () => ({ useCalendars: jest.fn() }));
jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
jest.mock('@/state/AlarmSessionProvider', () => ({ useAlarmSession: jest.fn() }));

// Thursday 10 December 2026, 21:54.
const NOW = new Date(2026, 11, 10, 21, 54);
const at = (day: number, hours: number, minutes = 0) =>
  new Date(2026, 11, day, hours, minutes).getTime();

function setup(options: FakeAppStateOptions = {}) {
  const state = fakeAppState(options);
  const session = fakeSession();
  jest.mocked(useAppState).mockReturnValue(state);
  jest.mocked(useAlarmSession).mockReturnValue(session);
  renderScreen('Home', HomeScreen);
  return { state, session };
}

const WORK = alarmWith({
  id: 'work',
  time: { hours: 7, minutes: 30 },
  repeatDays: [1, 2, 3, 4, 5],
  label: 'Work',
});
const NAP = alarmWith({
  id: 'nap',
  time: { hours: 23, minutes: 15 },
  module: 'normal',
  triggerAt: at(10, 23, 15),
});
const EARLY = alarmWith({ id: 'early', time: { hours: 5, minutes: 0 }, enabled: false });

function card(id: string) {
  return within(screen.getByTestId(`alarm-card-${id}`));
}

describe('HomeScreen', () => {
  beforeEach(() => {
    resetDismissedHints();
    fixDate(NOW);
    jest.mocked(useCalendars).mockReturnValue(localeCalendar(true, 2));
  });

  afterEach(() => jest.useRealTimers());

  it('has a top bar with the app name', () => {
    setup();
    expect(screen.getByText(APP_NAME)).toBeOnTheScreen();
  });

  it('counts down to the soonest alarm in the header, and says when it rings', () => {
    setup({ data: { alarms: [WORK, NAP, EARLY] } });
    expect(screen.getByTestId('next-alarm-title')).toHaveTextContent('Alarm in 1 hour 21 minutes');
    expect(screen.getByTestId('next-alarm-when')).toHaveTextContent('Today, 23:15');
  });

  it('says when every alarm is off', () => {
    setup({ data: { alarms: [EARLY] } });
    expect(screen.getByTestId('next-alarm-title')).toHaveTextContent('All alarms are off');
    expect(screen.queryByTestId('next-alarm-when')).toBeNull();
    expect(screen.queryByTestId('alarms-empty')).toBeNull();
  });

  it('shows an empty list when there are no alarms', () => {
    setup({ data: { alarms: [] } });
    expect(screen.getByTestId('next-alarm-title')).toHaveTextContent('No alarms');
    expect(screen.getByText('Add one with the + button.')).toBeOnTheScreen();
  });

  it('lists the alarms by their time of day', () => {
    setup({ data: { alarms: [NAP, WORK, EARLY] } });
    const times = screen.getAllByTestId(/^alarm-card-\w+-time$/).map((node) => node.props.children);
    expect(times).toEqual(['05:00', '07:30', '23:15']);
  });

  it('shows the label, the days and the type on a repeating alarm', () => {
    setup({ data: { alarms: [WORK] } });
    expect(card('work').getByText('Work')).toBeOnTheScreen();
    // The seven letters are only drawn (the card reads out "Weekdays"), Monday first in the UK.
    const days = card('work').getByTestId('alarm-card-work-days', { includeHiddenElements: true });
    expect(days).toHaveTextContent('MTWTFSS');
    expect(card('work').getByText('Bubble game')).toBeOnTheScreen();
    expect(screen.getByLabelText('07:30, Work, Weekdays, Bubble game')).toBeOnTheScreen();
  });

  it('gives the day of a one-shot alarm', () => {
    setup({ data: { alarms: [NAP, EARLY] } });
    expect(card('nap').getByText('Today')).toBeOnTheScreen();
    expect(card('nap').getByText('Normal')).toBeOnTheScreen();
    expect(card('early').getByText('Tomorrow')).toBeOnTheScreen();
  });

  it('writes the times on a 12 hour clock when the phone uses one', () => {
    jest.mocked(useCalendars).mockReturnValue(localeCalendar(false, 1));
    setup({ data: { alarms: [NAP] } });
    expect(card('nap').getByText('11:15')).toBeOnTheScreen();
    expect(card('nap').getByText('PM')).toBeOnTheScreen();
    expect(screen.getByTestId('next-alarm-when')).toHaveTextContent('Today, 11:15 PM');
  });

  it('switches an alarm on and off with its switch', () => {
    const { state } = setup({ data: { alarms: [WORK, EARLY] } });
    const early = screen.getByRole('switch', { name: '05:00 alarm' });
    expect(early).not.toBeChecked();
    fireEvent.press(early);
    expect(state.actions.setAlarmEnabled).toHaveBeenCalledWith('early', true);

    fireEvent.press(screen.getByRole('switch', { name: '07:30 alarm, Work' }));
    expect(state.actions.setAlarmEnabled).toHaveBeenCalledWith('work', false);
  });

  it('opens an alarm in the editor', () => {
    setup({ data: { alarms: [WORK] } });
    fireEvent.press(screen.getByTestId('alarm-card-work-open'));
    expect(screen.getByText('AlarmEditor placeholder')).toBeOnTheScreen();
    expect(screen.getByTestId('placeholder-params')).toHaveTextContent('{"alarmId":"work"}');
  });

  it('opens the editor on a new alarm with the + button', () => {
    setup();
    fireEvent.press(screen.getByLabelText('Add alarm'));
    expect(screen.getByText('AlarmEditor placeholder')).toBeOnTheScreen();
    expect(screen.getByTestId('placeholder-params')).toHaveTextContent('{}');
  });

  it('asks before deleting an alarm on a long press', async () => {
    const { state } = setup({ data: { alarms: [WORK, NAP] } });
    fireEvent(screen.getByTestId('alarm-card-work-open'), 'longPress');
    expect(await screen.findByText('Delete this alarm?')).toBeOnTheScreen();
    expect(screen.getByText('The 07:30 alarm (Work) goes for good.')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('delete-alarm-confirm'));
    expect(state.actions.deleteAlarm).toHaveBeenCalledWith('work');
  });

  it('keeps the alarm when the delete question is cancelled', async () => {
    const { state } = setup({ data: { alarms: [NAP] } });
    fireEvent(screen.getByTestId('alarm-card-nap-open'), 'longPress');
    fireEvent.press(await screen.findByTestId('delete-alarm-cancel'));
    expect(state.actions.deleteAlarm).not.toHaveBeenCalled();
  });

  it('starts a test alarm from the menu', async () => {
    const { session } = setup();
    fireEvent.press(screen.getByTestId('home-menu'));
    fireEvent.press(await screen.findByTestId('menu-test'));
    expect(session.startTest).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['menu-play', 'Play placeholder'],
    ['menu-play-plop', 'Plop placeholder'],
    ['menu-settings', 'Settings placeholder'],
    ['menu-about', 'About placeholder'],
  ])('opens a screen from the menu (%s)', async (item, placeholder) => {
    setup();
    fireEvent.press(screen.getByTestId('home-menu'));
    fireEvent.press(await screen.findByTestId(item));
    expect(await screen.findByText(placeholder)).toBeOnTheScreen();
  });

  it('checks the capabilities when it opens', () => {
    const { state } = setup();
    expect(state.refreshCapabilities).toHaveBeenCalled();
  });

  it('says nothing when everything is allowed', () => {
    setup({ capabilities: ALL_GRANTED });
    expect(screen.queryByTestId('alarm-blockers')).toBeNull();
  });

  it('offers to fix missing Android permissions', async () => {
    const { state } = setup({
      data: { alarms: [WORK] },
      capabilities: { ...ALL_GRANTED, notifications: false, exactAlarms: false },
    });
    fireEvent.press(screen.getByTestId('blocker-notifications-fix'));
    expect(state.requestPermissions).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('blocker-exactAlarms-fix'));
    expect(state.openPlatformSettings).toHaveBeenCalledWith('exactAlarm');
    await waitFor(() => expect(state.refreshCapabilities.mock.calls.length).toBeGreaterThan(1));
  });

  it('on the web, asks to keep the tab open while an alarm is on', () => {
    setup({
      kind: 'web',
      data: { alarms: [WORK] },
      capabilities: { ...ALL_GRANTED, backgroundAlarms: false },
    });
    expect(screen.getByText(/Keep this tab open/)).toBeOnTheScreen();
    expect(screen.queryByTestId('blocker-keepOpen-fix')).toBeNull();
  });

  it('puts the keep-open hint away for the session, but keeps a permission to fix', () => {
    const options: FakeAppStateOptions = {
      kind: 'web',
      data: { alarms: [WORK] },
      capabilities: { ...ALL_GRANTED, backgroundAlarms: false, notifications: false },
    };
    setup(options);
    fireEvent.press(screen.getByTestId('blocker-keepOpen-dismiss'));
    expect(screen.queryByTestId('blocker-keepOpen')).toBeNull();
    expect(screen.getByTestId('blocker-notifications-fix')).toBeOnTheScreen();
    expect(screen.queryByTestId('blocker-notifications-dismiss')).toBeNull();

    screen.unmount();
    setup(options);
    expect(screen.queryByTestId('blocker-keepOpen')).toBeNull();
  });

  it('reads out the whole reason while showing the short one', () => {
    setup({ data: { alarms: [WORK] }, capabilities: { ...ALL_GRANTED, exactAlarms: false } });
    expect(screen.getByText('Exact alarms are off, it may ring late')).toBeOnTheScreen();
    expect(screen.getByLabelText(/may ring late or not at all/)).toBeOnTheScreen();
  });
});
