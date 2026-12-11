/**
 * @fileoverview The Ring screen wiring: it shows the session from the provider, leaves by itself
 * once the session is dismissed (except after a winning Blubbels game), keeps the screen on and
 * blocks the Android back button while the alarm is live.
 */
import { render, screen } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { BackHandler } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from '@/constants/theme';
import { defaultAppData } from '@/core/alarm/settings';
import { alarmWith, ring, T0 } from '@/core/alarm/test-utils';
import { useAlarmMotion, useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import type { Alarm, SessionState } from '@/types/alarm.types';
import type { AlarmSessionValue, AppStateValue } from '@/types/state.types';
import RingScreen from './RingScreen';

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
// The game itself is tested elsewhere; a stand-in keeps its animation loop out of these tests.
jest.mock('@/components/blubbels/BlubbelsGame', () => ({ BlubbelsGame: () => null }));
jest.mock('@/state/AlarmSessionProvider', () => ({
  useAlarmSession: jest.fn(),
  useAlarmMotion: jest.fn(() => ({ available: null, level: 0 })),
}));
jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));

const METRICS = {
  frame: { x: 0, y: 0, width: 412, height: 915 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function show(session: SessionState | null, alarms: Alarm[] = []): AlarmSessionValue {
  const value: AlarmSessionValue = {
    session,
    now: T0,
    send: jest.fn(),
    startTest: jest.fn(),
    close: jest.fn(),
  };
  jest.mocked(useAlarmSession).mockReturnValue(value);
  jest.mocked(useAlarmMotion).mockReturnValue({ available: null, level: 0 });
  jest.mocked(useAppState).mockReturnValue({
    data: { ...defaultAppData(), alarms },
  } as Partial<AppStateValue> as AppStateValue);
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme}>
        <RingScreen />
      </PaperProvider>
    </SafeAreaProvider>,
  );
  return value;
}

function dismissed(session: SessionState, reason: SessionState['dismissReason']): SessionState {
  return { ...session, phase: 'dismissed', dismissReason: reason, playing: false };
}

describe('RingScreen', () => {
  it('shows the ringing session, keeps the screen on and blocks Back', () => {
    const backPress = jest.spyOn(BackHandler, 'addEventListener');
    const value = show(ring('normal'));
    expect(screen.getByTestId('ring-screen')).toBeOnTheScreen();
    expect(screen.getByTestId('ring-stop')).toBeOnTheScreen();
    expect(useKeepAwake).toHaveBeenCalled();
    expect(backPress).toHaveBeenCalledWith('hardwareBackPress', expect.any(Function));
    const handler = backPress.mock.calls[0][1];
    expect(handler({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true);
    expect(value.close).not.toHaveBeenCalled();
    backPress.mockRestore();
  });

  it('shows the label of the alarm that rings, and none for an alarm without one', () => {
    const bins = alarmWith({ id: 'bins', label: 'Bins out' });
    const plain = alarmWith({ id: 'plain' });
    show({ ...ring('normal'), alarmId: 'bins' }, [plain, bins]);
    expect(screen.getByTestId('ring-label')).toHaveTextContent('Bins out');
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Alarm');
    screen.unmount();

    show({ ...ring('normal'), alarmId: 'plain' }, [plain, bins]);
    expect(screen.queryByTestId('ring-label')).toBeNull();
  });

  it('leaves by itself once the alarm is stopped', () => {
    const value = show(dismissed(ring('normal'), 'stopped'));
    expect(value.close).toHaveBeenCalledTimes(1);
  });

  it('leaves by itself when a Movement alarm stops', () => {
    const value = show(dismissed(ring('movement'), 'charger'));
    expect(value.close).toHaveBeenCalledTimes(1);
  });

  it('waits for OK after a winning Blubbels game', () => {
    const value = show(dismissed(ring('blubbels'), 'score'));
    expect(value.close).not.toHaveBeenCalled();
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Alarm off');
  });

  it('shows an empty background without a session', () => {
    show(null);
    expect(screen.queryByTestId('ring-screen')).toBeNull();
  });
});
