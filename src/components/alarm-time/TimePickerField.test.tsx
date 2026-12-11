/**
 * @fileoverview The big alarm time opens the system time picker: Android's clock dialog with the
 * phone's 12 or 24 hour format, or the iOS wheels in a dialog. Only a new time is reported.
 */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { TimePickerField } from './TimePickerField';
import { renderInPaper } from './test-utils';

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: jest.fn(() => null),
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn(() => Promise.resolve(true)) },
}));

const TIME = { hours: 7, minutes: 30 };
const CHANGE_EVENT = { nativeEvent: { timestamp: 0, utcOffset: 0 } };

type AndroidOptions = Parameters<typeof DateTimePickerAndroid.open>[0];

function lastAndroidOptions(): AndroidOptions {
  const calls = jest.mocked(DateTimePickerAndroid.open).mock.calls;
  const options = calls.at(-1)?.[0];
  if (options === undefined) {
    throw new Error('the Android picker was not opened');
  }
  return options;
}

function renderField(uses24Hour = true) {
  const onChange = jest.fn();
  const view = renderInPaper(
    <TimePickerField time={TIME} uses24Hour={uses24Hour} onChange={onChange} />,
  );
  return { onChange, view };
}

describe('TimePickerField on Android', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(DateTimePickerAndroid.open).mockClear();
    jest.mocked(DateTimePickerAndroid.dismiss).mockClear();
  });

  it('opens the system clock dialog at the alarm time in the phone format', () => {
    renderField(false);
    fireEvent.press(screen.getByTestId('alarm-time'));
    const options = lastAndroidOptions();
    expect(options.mode).toBe('time');
    expect(options.is24Hour).toBe(false);
    expect(options.value.getHours()).toBe(7);
    expect(options.value.getMinutes()).toBe(30);
  });

  it('reports the picked time', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('alarm-time'));
    act(() => lastAndroidOptions().onValueChange?.(CHANGE_EVENT, new Date(2026, 11, 10, 6, 45)));
    expect(onChange).toHaveBeenCalledWith({ hours: 6, minutes: 45 });
  });

  it('says nothing when the same time is set again', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('alarm-time'));
    act(() => lastAndroidOptions().onValueChange?.(CHANGE_EVENT, new Date(2026, 11, 10, 7, 30)));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes an open dialog when the page goes away', () => {
    const { view } = renderField();
    view.unmount();
    expect(DateTimePickerAndroid.dismiss).toHaveBeenCalledWith('time');
  });
});

describe('TimePickerField on iOS', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.mocked(DateTimePicker).mockClear();
  });

  function wheelProps() {
    const props = jest.mocked(DateTimePicker).mock.calls.at(-1)?.[0];
    if (props === undefined || !('onValueChange' in props)) {
      throw new Error('the iOS picker is not showing');
    }
    return props;
  }

  it('shows the time wheels in a dialog and sets the time they show', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('alarm-time'));
    expect(screen.getByTestId('alarm-time-dialog')).toBeOnTheScreen();
    act(() => wheelProps().onValueChange?.(CHANGE_EVENT, new Date(2026, 11, 10, 8, 15)));
    fireEvent.press(screen.getByTestId('alarm-time-set'));
    expect(onChange).toHaveBeenCalledWith({ hours: 8, minutes: 15 });
  });

  it('keeps the time when cancelled', () => {
    const { onChange } = renderField();
    fireEvent.press(screen.getByTestId('alarm-time'));
    act(() => wheelProps().onValueChange?.(CHANGE_EVENT, new Date(2026, 11, 10, 8, 15)));
    fireEvent.press(screen.getByTestId('alarm-time-cancel'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
