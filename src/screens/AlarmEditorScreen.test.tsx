/**
 * @fileoverview The alarm editor: a new alarm and an existing one, the time, the repeat days, the
 * label, Save, Cancel and Delete, and the draft it shares with Alarm type and Previous times.
 */
import DateTimePicker from '@react-native-community/datetimepicker';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useCalendars } from 'expo-localization';
import { Text } from 'react-native';
import { alarmWith } from '@/core/alarm/test-utils';
import type { RootStackParamList } from '@/navigation/navigation.types';
import { useAppState } from '@/state/AppStateProvider';
import AlarmEditorScreen from './AlarmEditorScreen';
import AlarmTypeScreen from './AlarmTypeScreen';
import HistoryScreen from './HistoryScreen';
import {
  type FakeAppState,
  fakeAppState,
  fixDate,
  localeCalendar,
  renderScreen,
  TestProviders,
  testNavigation,
} from './test-utils';

// The system time picker is native; the tests drive the iOS wheels' callback themselves.
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: jest.fn(() => null),
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn(() => Promise.resolve(true)) },
}));
jest.mock('expo-localization', () => ({ useCalendars: jest.fn() }));
jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

// Thursday 10 December 2026, 21:54.
const NOW = new Date(2026, 11, 10, 21, 54);
const GYM = alarmWith({
  id: 'gym',
  time: { hours: 6, minutes: 15 },
  repeatDays: [1, 3],
  module: 'movement',
  label: 'Gym',
  enabled: false,
});

function mockAppState(alarms = [GYM]): FakeAppState {
  const state = fakeAppState({
    data: { alarms, history: { used: { '05:45': 2 }, favorites: [] } },
  });
  jest.mocked(useAppState).mockReturnValue(state);
  return state;
}

function openEditor(alarmId?: string) {
  const state = mockAppState();
  renderScreen('AlarmEditor', AlarmEditorScreen, {
    params: alarmId === undefined ? {} : { alarmId },
    below: ['Home'],
  });
  return state;
}

/** Picks `hours`:`minutes` in the iOS time wheels and presses Set. */
function pickTime(hours: number, minutes: number) {
  fireEvent.press(screen.getByTestId('alarm-time'));
  const wheels = jest.mocked(DateTimePicker).mock.calls.at(-1)?.[0];
  act(() => {
    if (wheels !== undefined && 'onValueChange' in wheels) {
      wheels.onValueChange?.(
        { nativeEvent: { timestamp: 0, utcOffset: 0 } },
        new Date(2026, 11, 10, hours, minutes),
      );
    }
  });
  fireEvent.press(screen.getByTestId('alarm-time-set'));
}

beforeEach(() => {
  fixDate(NOW);
  jest.mocked(useCalendars).mockReturnValue(localeCalendar(true, 2));
});

afterEach(() => jest.useRealTimers());

describe('AlarmEditorScreen, a new alarm', () => {
  it('starts at the next whole hour, once, of the default type', () => {
    openEditor();
    expect(testNavigation.getCurrentOptions()).toMatchObject({ title: 'Add alarm' });
    expect(screen.getByTestId('alarm-time-text')).toHaveTextContent('22:00');
    expect(screen.getByTestId('editor-time-left')).toHaveTextContent('Alarm in 6 minutes');
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Once');
    expect(screen.getByText('Bubble game')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Delete alarm')).toBeNull();
  });

  it('saves the time, days and label, switched on, and goes back home', () => {
    const state = openEditor();
    pickTime(6, 45);
    for (const day of [1, 2, 3, 4, 5]) {
      fireEvent.press(screen.getByTestId(`repeat-day-${day}`));
    }
    fireEvent.changeText(screen.getByTestId('editor-label'), ' Work ');
    expect(screen.getByTestId('alarm-time-text')).toHaveTextContent('06:45');
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Weekdays');
    expect(screen.getByTestId('editor-time-left')).toHaveTextContent('Alarm in 8 hours 51 minutes');

    fireEvent.press(screen.getByTestId('editor-save'));

    expect(state.actions.addAlarm).toHaveBeenCalledWith({
      time: { hours: 6, minutes: 45 },
      repeatDays: [1, 2, 3, 4, 5],
      module: 'blubbels',
      label: 'Work',
      enabled: true,
    });
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('marks the chosen days, in the order of the week', () => {
    openEditor();
    const order = screen.getAllByRole('checkbox').map((day) => day.props.accessibilityLabel);
    expect(order).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
    fireEvent.press(screen.getByLabelText('Saturday'));
    expect(screen.getByLabelText('Saturday')).toBeChecked();
    expect(screen.getByLabelText('Sunday')).not.toBeChecked();
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Every Saturday');
  });

  it('starts the week on Sunday where the phone does', () => {
    jest.mocked(useCalendars).mockReturnValue(localeCalendar(false, 1));
    openEditor();
    expect(screen.getAllByRole('checkbox')[0]).toHaveProp('accessibilityLabel', 'Sunday');
    expect(screen.getByText('10:00')).toBeOnTheScreen();
    expect(screen.getByText('PM')).toBeOnTheScreen();
  });

  it('leaves without saving on Cancel', () => {
    const state = openEditor();
    pickTime(5, 0);
    fireEvent.press(screen.getByTestId('editor-cancel'));
    expect(state.actions.addAlarm).not.toHaveBeenCalled();
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });
});

describe('AlarmEditorScreen, an existing alarm', () => {
  it('shows the alarm as it is', () => {
    openEditor('gym');
    expect(testNavigation.getCurrentOptions()).toMatchObject({ title: 'Edit alarm' });
    expect(screen.getByTestId('alarm-time-text')).toHaveTextContent('06:15');
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Mon, Wed');
    expect(screen.getByTestId('editor-label')).toHaveProp('value', 'Gym');
    expect(screen.getByText('Movement')).toBeOnTheScreen();
  });

  it('saves the changes and switches it on', () => {
    const state = openEditor('gym');
    fireEvent.press(screen.getByTestId('repeat-day-3'));
    fireEvent.press(screen.getByTestId('editor-save'));
    expect(state.actions.updateAlarm).toHaveBeenCalledWith('gym', {
      time: { hours: 6, minutes: 15 },
      repeatDays: [1],
      module: 'movement',
      label: 'Gym',
      enabled: true,
    });
  });

  it('deletes it after asking', async () => {
    const state = openEditor('gym');
    fireEvent.press(screen.getByLabelText('Delete alarm'));
    expect(await screen.findByText('The 06:15 alarm (Gym) goes for good.')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('delete-alarm-confirm'));
    expect(state.actions.deleteAlarm).toHaveBeenCalledWith('gym');
    expect(screen.getByText('Home placeholder')).toBeOnTheScreen();
  });

  it('keeps it when the question is cancelled', async () => {
    const state = openEditor('gym');
    fireEvent.press(screen.getByLabelText('Delete alarm'));
    fireEvent.press(await screen.findByTestId('delete-alarm-cancel'));
    expect(state.actions.deleteAlarm).not.toHaveBeenCalled();
    expect(screen.getByTestId('alarm-editor')).toBeOnTheScreen();
  });

  it('treats an unknown alarm as a new one', () => {
    openEditor('gone');
    expect(testNavigation.getCurrentOptions()).toMatchObject({ title: 'Add alarm' });
    expect(screen.queryByLabelText('Delete alarm')).toBeNull();
  });
});

const Stack = createNativeStackNavigator<RootStackParamList>();

function HomeStandIn() {
  return <Text>Home placeholder</Text>;
}

describe('AlarmEditorScreen with Alarm type and Previous times', () => {
  function renderStack() {
    const state = mockAppState();
    render(
      <TestProviders
        initialState={{
          index: 1,
          routes: [{ name: 'Home' }, { name: 'AlarmEditor', params: { alarmId: 'gym' } }],
        }}
      >
        <Stack.Navigator>
          <Stack.Screen name="Home" component={HomeStandIn} />
          <Stack.Screen name="AlarmEditor" component={AlarmEditorScreen} />
          <Stack.Screen name="AlarmType" component={AlarmTypeScreen} />
          <Stack.Screen name="History" component={HistoryScreen} />
        </Stack.Navigator>
      </TestProviders>,
    );
    return state;
  }

  it('takes the type chosen on Alarm type, and stores it only on Save', async () => {
    const state = renderStack();
    fireEvent.press(screen.getByTestId('editor-alarm-type'));
    expect(await screen.findByTestId('alarm-type-screen')).toBeOnTheScreen();
    expect(screen.getByTestId('module-movement')).toBeChecked();

    fireEvent.press(screen.getByTestId('module-normal'));
    expect(screen.getByTestId('module-normal')).toBeChecked();
    expect(state.actions.updateAlarm).not.toHaveBeenCalled();
    expect(state.actions.updateSettings).not.toHaveBeenCalled();
    act(() => testNavigation.goBack());

    expect(await screen.findByText('Normal')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('editor-save'));
    expect(state.actions.updateAlarm).toHaveBeenCalledWith(
      'gym',
      expect.objectContaining({ module: 'normal' }),
    );
  });

  it('takes a time picked on Previous times and goes back to the editor', async () => {
    const state = renderStack();
    fireEvent.press(screen.getByTestId('editor-history'));
    fireEvent.press(await screen.findByTestId('history-used-05:45'));

    expect(await screen.findByTestId('alarm-editor')).toBeOnTheScreen();
    expect(screen.getByTestId('alarm-time-text')).toHaveTextContent('05:45');
    expect(state.actions.addAlarm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('editor-save'));
    expect(state.actions.updateAlarm).toHaveBeenCalledWith(
      'gym',
      expect.objectContaining({ time: { hours: 5, minutes: 45 }, enabled: true }),
    );
  });
});
