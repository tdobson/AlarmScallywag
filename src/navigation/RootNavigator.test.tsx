/**
 * @fileoverview The root stack: the normal screens when nothing rings, only Ring while a session
 * exists, and the web links.
 */
import { getStateFromPath } from '@react-navigation/native';
import { render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from '@/constants/theme';
import { startSession } from '@/core/alarm/session';
import { fakeAppState, fakeSession, PAPER_TEST_SETTINGS } from '@/screens/test-utils';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import { linking } from './navigation-theme';
import { RootNavigator } from './RootNavigator';

jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
jest.mock('@/state/AlarmSessionProvider', () => ({ useAlarmSession: jest.fn() }));
jest.mock('@/screens/RingScreen', () => {
  const { Text } = require('react-native');
  return {
    __esModule: true,
    default: function MockRingScreen() {
      return <Text>Ring screen</Text>;
    },
  };
});

const mockAppState = jest.mocked(useAppState);
const mockSession = jest.mocked(useAlarmSession);

const METRICS = {
  frame: { x: 0, y: 0, width: 412, height: 915 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function App() {
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme} settings={PAPER_TEST_SETTINGS}>
        <RootNavigator />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const ringing = () => startSession('blubbels', 1_000, { test: false });

beforeEach(() => {
  mockAppState.mockReturnValue(fakeAppState());
});

describe('RootNavigator', () => {
  it('starts at Home when no alarm is ringing', async () => {
    mockSession.mockReturnValue(fakeSession());
    render(<App />);
    expect(await screen.findByTestId('home-screen')).toBeOnTheScreen();
    expect(screen.queryByText('Ring screen')).toBeNull();
  });

  it('shows only the Ring screen while a session exists', async () => {
    mockSession.mockReturnValue(fakeSession({ session: ringing() }));
    render(<App />);
    expect(await screen.findByText('Ring screen')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-screen')).toBeNull();
  });

  it('drops every other screen when an alarm starts, and comes back to Home after it', async () => {
    mockSession.mockReturnValue(fakeSession());
    render(<App />);
    await screen.findByTestId('home-screen');
    mockSession.mockReturnValue(fakeSession({ session: ringing() }));
    screen.rerender(<App />);
    expect(screen.getByText('Ring screen')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-screen')).toBeNull();

    mockSession.mockReturnValue(fakeSession());
    screen.rerender(<App />);
    expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
    expect(screen.queryByText('Ring screen')).toBeNull();
  });
});

describe('linking', () => {
  it.each([
    ['/', 'Home'],
    ['/alarm-type', 'AlarmType'],
    ['/settings', 'Settings'],
    ['/history', 'History'],
    ['/about', 'About'],
    ['/play', 'Play'],
  ])('maps %s to %s', (path, name) => {
    const state = getStateFromPath(path, linking.config);
    expect(state?.routes.at(-1)?.name).toBe(name);
  });

  it('maps /alarm to the editor on a new alarm, and /alarm/<id> to that alarm', () => {
    const fresh = getStateFromPath('/alarm', linking.config)?.routes.at(-1);
    expect(fresh?.name).toBe('AlarmEditor');
    expect(JSON.stringify(fresh?.params ?? {})).toBe('{}');
    const existing = getStateFromPath('/alarm/mmk5w4g0-1x9zq3', linking.config)?.routes.at(-1);
    expect(existing).toMatchObject({ name: 'AlarmEditor', params: { alarmId: 'mmk5w4g0-1x9zq3' } });
  });
});
