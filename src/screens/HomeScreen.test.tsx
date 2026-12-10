/**
 * @fileoverview Home: the clock card wired to the app state, its links, the overflow menu and the
 * strip that says what stops the alarm.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import HomeScreen from './HomeScreen';
import { resetDismissedHints } from './home/use-dismissed-hints';
import {
  ALL_GRANTED,
  type FakeAppStateOptions,
  fakeAppState,
  fakeSession,
  renderScreen,
} from './test-utils';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
jest.mock('@/state/AlarmSessionProvider', () => ({ useAlarmSession: jest.fn() }));

const TIME = { hours: 7, minutes: 30 };

function setup(options: FakeAppStateOptions = {}) {
  const state = fakeAppState(options);
  const session = fakeSession();
  jest.mocked(useAppState).mockReturnValue(state);
  jest.mocked(useAlarmSession).mockReturnValue(session);
  renderScreen('Home', HomeScreen);
  return { state, session };
}

function alarmOn(): FakeAppStateOptions['data'] {
  return { alarm: { time: TIME, enabled: true, triggerAt: Date.now() + 2 * 3_600_000 + 90_000 } };
}

function flip() {
  fireEvent.press(screen.getByLabelText('Alarm settings'));
}

describe('HomeScreen', () => {
  beforeEach(() => resetDismissedHints());

  it('shows the clock with "No alarm" while the alarm is off', () => {
    setup();
    expect(screen.getByText('No alarm')).toBeOnTheScreen();
  });

  it('shows the alarm time on the front while the alarm is on', () => {
    setup({ data: alarmOn() });
    expect(screen.getByText('Alarm at 07:30')).toBeOnTheScreen();
  });

  it('turns over to the alarm settings, with the time left and the alarm type', () => {
    setup({ data: alarmOn() });
    flip();
    expect(screen.getByText('Blubbels alarm >')).toBeOnTheScreen();
    expect(screen.getByText('Until alarm:\n2 hours 1 minute')).toBeOnTheScreen();
  });

  it('switches the alarm on through the app state', () => {
    const { state } = setup();
    flip();
    fireEvent.press(screen.getByTestId('alarm-switch'));
    expect(state.actions.setAlarmEnabled).toHaveBeenCalledWith(true);
  });

  it('opens Previous alarms from the back of the card', () => {
    setup();
    flip();
    fireEvent.press(screen.getByTestId('link-history'));
    expect(screen.getByText('History placeholder')).toBeOnTheScreen();
  });

  it('opens the alarm type from the back of the card', () => {
    setup();
    flip();
    fireEvent.press(screen.getByTestId('link-alarm-type'));
    expect(screen.getByText('AlarmType placeholder')).toBeOnTheScreen();
  });

  it('starts a test alarm from the menu', async () => {
    const { session } = setup();
    fireEvent.press(screen.getByTestId('home-menu'));
    fireEvent.press(await screen.findByTestId('menu-test'));
    expect(session.startTest).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['menu-play', 'Play placeholder'],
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
      capabilities: { ...ALL_GRANTED, notifications: false, exactAlarms: false },
    });
    fireEvent.press(screen.getByTestId('blocker-notifications-fix'));
    expect(state.requestPermissions).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('blocker-exactAlarms-fix'));
    expect(state.openPlatformSettings).toHaveBeenCalledWith('exactAlarm');
    await waitFor(() => expect(state.refreshCapabilities.mock.calls.length).toBeGreaterThan(1));
  });

  it('on the web, asks to keep the tab open while the alarm is on', () => {
    setup({
      kind: 'web',
      data: alarmOn(),
      capabilities: { ...ALL_GRANTED, backgroundAlarms: false },
    });
    expect(screen.getByText(/Keep this tab open/)).toBeOnTheScreen();
    expect(screen.queryByTestId('blocker-keepOpen-fix')).toBeNull();
  });

  it('puts the keep-open hint away for the session, but keeps a permission to fix', () => {
    const options: FakeAppStateOptions = {
      kind: 'web',
      data: alarmOn(),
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
    setup({ capabilities: { ...ALL_GRANTED, exactAlarms: false } });
    expect(screen.getByText('Exact alarms are off, it may ring late')).toBeOnTheScreen();
    expect(screen.getByLabelText(/may ring late or not at all/)).toBeOnTheScreen();
  });
});
