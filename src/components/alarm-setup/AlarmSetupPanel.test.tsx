/**
 * @fileoverview The alarm settings page: the time, the switch with the time left, the rows that
 * open other screens, and the back arrow.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { useCalendars } from 'expo-localization';
import { AlarmSetupPanel, type AlarmSetupPanelProps } from './AlarmSetupPanel';
import { renderInPaper } from './test-utils';

jest.mock('expo-localization', () => ({ useCalendars: jest.fn() }));

function clockFormat(uses24hourClock: boolean | null) {
  jest
    .mocked(useCalendars)
    .mockReturnValue([
      { calendar: null, timeZone: 'Europe/London', uses24hourClock, firstWeekday: 1 },
    ]);
}

function setup(overrides: Partial<AlarmSetupPanelProps> = {}) {
  const props: AlarmSetupPanelProps = {
    hours: 7,
    minutes: 30,
    alarmOn: false,
    untilText: null,
    alarmTypeName: 'Bubble game',
    onChangeTime: jest.fn(),
    onToggleAlarm: jest.fn(),
    onPressHistory: jest.fn(),
    onPressAlarmType: jest.fn(),
    onFlip: jest.fn(),
    ...overrides,
  };
  renderInPaper(<AlarmSetupPanel {...props} />);
  return props;
}

describe('AlarmSetupPanel', () => {
  beforeEach(() => clockFormat(true));

  it('shows the alarm time large, with a label that says how to change it', () => {
    setup();
    expect(screen.getByText('07:30')).toBeOnTheScreen();
    expect(screen.getByLabelText('Alarm time, 07:30, double tap to change')).toBeOnTheScreen();
  });

  it('writes the time on a 12 hour clock when the phone uses one', () => {
    clockFormat(false);
    setup({ hours: 19, minutes: 5 });
    expect(screen.getByText('7:05')).toBeOnTheScreen();
    expect(screen.getByText('PM')).toBeOnTheScreen();
    expect(screen.getByLabelText('Alarm time, 7:05 PM, double tap to change')).toBeOnTheScreen();
  });

  it('counts an unknown clock format as 24 hour', () => {
    clockFormat(null);
    setup({ hours: 19, minutes: 5 });
    expect(screen.getByText('19:05')).toBeOnTheScreen();
  });

  it('switches the alarm on and off with the switch row', () => {
    const props = setup();
    fireEvent.press(screen.getByTestId('alarm-switch'));
    expect(props.onToggleAlarm).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: /Alarm/ })).toBeOnTheScreen();
  });

  it('says how long until the alarm only while it is on', () => {
    setup({ alarmOn: true, untilText: '2 hours 10 minutes' });
    expect(screen.getByTestId('until-alarm')).toHaveTextContent('Rings in 2 hours 10 minutes');
    expect(screen.getByRole('switch', { checked: true })).toBeOnTheScreen();
  });

  it('hides the time left while the alarm is off', () => {
    setup({ alarmOn: false, untilText: '2 hours 10 minutes' });
    expect(screen.queryByTestId('until-alarm')).toBeNull();
  });

  it('opens Previous alarms and the alarm type from their rows', () => {
    const props = setup({ alarmTypeName: 'Movement' });
    expect(screen.getByText('Movement')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('link-history'));
    expect(props.onPressHistory).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('link-alarm-type'));
    expect(props.onPressAlarmType).toHaveBeenCalledTimes(1);
  });

  it('turns back to the clock with the back arrow', () => {
    const props = setup();
    fireEvent.press(screen.getByTestId('alarm-setup-close'));
    expect(props.onFlip).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Back to the clock')).toBeOnTheScreen();
  });
});
