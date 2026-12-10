/**
 * @fileoverview The settings face: wheels, switch, the time left, links and the Ok! corner.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { WakedoBack, type WakedoBackProps } from './WakedoBack';

function setup(overrides: Partial<WakedoBackProps> = {}) {
  const props: WakedoBackProps = {
    hours: 7,
    minutes: 30,
    alarmOn: true,
    untilText: '9 hours 36 minutes',
    alarmTypeName: 'Blubbels',
    onChangeTime: jest.fn(),
    onToggleAlarm: jest.fn(),
    onPressHistory: jest.fn(),
    onPressAlarmType: jest.fn(),
    onFlip: jest.fn(),
    ...overrides,
  };
  render(<WakedoBack {...props} testID="back" />);
  return props;
}

describe('WakedoBack', () => {
  it('shows the title, the time left and the links', () => {
    setup();
    expect(screen.getByText('Alarm time:')).toBeTruthy();
    expect(screen.getByText('Until alarm:\n9 hours 36 minutes')).toBeTruthy();
    expect(screen.getByText('Previous alarms >')).toBeTruthy();
    expect(screen.getByText('Blubbels alarm >')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous alarms' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Blubbels alarm' })).toBeTruthy();
  });

  it('hides the time left while the alarm is off', () => {
    setup({ alarmOn: false });
    expect(screen.queryByText(/Until alarm/)).toBeNull();
  });

  it('reports a new hour with the current minutes', () => {
    const props = setup();
    fireEvent(screen.getByTestId('spinner-hours'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(props.onChangeTime).toHaveBeenLastCalledWith({ hours: 8, minutes: 30 });
  });

  it('keeps both changes when the two wheels settle one after the other', () => {
    const props = setup();
    fireEvent(screen.getByTestId('spinner-hours'), 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });
    fireEvent(screen.getByTestId('spinner-minutes'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(props.onChangeTime).toHaveBeenLastCalledWith({ hours: 6, minutes: 31 });
  });

  it('toggles the alarm with the switch', () => {
    const props = setup({ alarmOn: false });
    fireEvent.press(screen.getByTestId('alarm-switch'));
    expect(props.onToggleAlarm).toHaveBeenCalledWith(true);
  });

  it('opens the history and the alarm type', () => {
    const props = setup();
    fireEvent.press(screen.getByText('Previous alarms >'));
    fireEvent.press(screen.getByText('Blubbels alarm >'));
    expect(props.onPressHistory).toHaveBeenCalledTimes(1);
    expect(props.onPressAlarmType).toHaveBeenCalledTimes(1);
  });

  it('flips back with Ok!', () => {
    const props = setup();
    fireEvent.press(screen.getByRole('button', { name: 'Ok' }));
    expect(props.onFlip).toHaveBeenCalledTimes(1);
  });

  it('uses the original layout in a wide container', () => {
    setup();
    fireEvent(screen.getByTestId('back'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 1280, height: 720 } },
    });
    expect(screen.getByTestId('spinner-hours')).toBeTruthy();
    expect(screen.getByText('Ok!')).toBeTruthy();
  });
});
