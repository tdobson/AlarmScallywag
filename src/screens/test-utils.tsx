/**
 * @fileoverview Test helpers for the screens: a fake AppStateValue with jest.fn actions, and a
 * render that puts a screen in a real native stack with Paper and safe areas around it. Other
 * routes are placeholders that show "<Name> placeholder", so tests can see where a screen went.
 *
 * Tests mock the state hooks themselves (jest.mock is hoisted per file):
 *   jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
 */
import { NavigationContainer, useRoute } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { Text } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from '@/constants/theme';
import { defaultAppData } from '@/core/alarm/settings';
import type { RootScreenName, RootStackParamList } from '@/navigation/navigation.types';
import { navigationTheme } from '@/navigation/navigation-theme';
import { NOT_RINGING } from '@/services/alarm-platform-shared';
import type { AlarmDraft } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';
import type {
  AlarmPlatform,
  PlatformCapabilities,
  PlatformSettingsPage,
} from '@/types/platform.types';
import type { AlarmSessionValue, AppActions, AppStateValue } from '@/types/state.types';

export const ALL_GRANTED: PlatformCapabilities = {
  backgroundAlarms: true,
  exactAlarms: true,
  fullScreenIntent: true,
  notifications: true,
};

export interface FakeAppState extends AppStateValue {
  actions: jest.Mocked<AppActions>;
  requestPermissions: jest.Mock<Promise<void>, []>;
  openPlatformSettings: jest.Mock<Promise<void>, [PlatformSettingsPage]>;
  refreshCapabilities: jest.Mock<Promise<void>, []>;
}

export interface FakeAppStateOptions {
  data?: Partial<AppData>;
  capabilities?: PlatformCapabilities | null;
  kind?: AlarmPlatform['kind'];
}

function fakePlatform(kind: AlarmPlatform['kind']): AlarmPlatform {
  const done = () => Promise.resolve();
  return {
    kind,
    configure: done,
    scheduleAlarms: done,
    scheduleSnooze: done,
    cancelSnooze: done,
    startRinging: done,
    updateRinging: done,
    stopRinging: done,
    getRingingState: () => Promise.resolve({ ...NOT_RINGING }),
    onRing: () => () => undefined,
    getCapabilities: () => Promise.resolve(ALL_GRANTED),
    requestPermissions: () => Promise.resolve(ALL_GRANTED),
    openSettings: done,
  };
}

export function fakeAppState(options: FakeAppStateOptions = {}): FakeAppState {
  return {
    data: { ...defaultAppData(), ...options.data },
    actions: {
      addAlarm: jest.fn((_draft: AlarmDraft) => 'new-alarm'),
      updateAlarm: jest.fn(),
      setAlarmEnabled: jest.fn(),
      deleteAlarm: jest.fn(),
      setAlarmFromHistory: jest.fn(),
      updateSettings: jest.fn(),
      addFavorite: jest.fn(),
      removeHistoryItem: jest.fn(),
      clearHistory: jest.fn(),
      recordBlubbelsScore: jest.fn((_score: number) => false),
      recordPlopScore: jest.fn((_score: number) => false),
      alarmFinished: jest.fn(),
    },
    platform: fakePlatform(options.kind ?? 'android'),
    capabilities: options.capabilities === undefined ? ALL_GRANTED : options.capabilities,
    refreshCapabilities: jest.fn(() => Promise.resolve()),
    requestPermissions: jest.fn(() => Promise.resolve()),
    openPlatformSettings: jest.fn((_page: PlatformSettingsPage) => Promise.resolve()),
  };
}

export function fakeSession(overrides: Partial<AlarmSessionValue> = {}): AlarmSessionValue {
  return {
    session: null,
    now: 0,
    send: jest.fn(),
    startTest: jest.fn(),
    close: jest.fn(),
    ...overrides,
  };
}

/** Paper's icon font cannot load under Jest (expo-font needs expo-asset); draw no icons. */
export const PAPER_TEST_SETTINGS = { icon: () => null };

const METRICS = {
  frame: { x: 0, y: 0, width: 412, height: 915 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Paper, safe areas and a navigation container, as App.tsx sets them up. */
export function TestProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme} settings={PAPER_TEST_SETTINGS}>
        <NavigationContainer theme={navigationTheme}>{children}</NavigationContainer>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const Stack = createNativeStackNavigator<RootStackParamList>();

const ROUTES: readonly RootScreenName[] = [
  'Home',
  'AlarmType',
  'Settings',
  'History',
  'About',
  'Play',
  'Plop',
];

/** Stands in for every route but the one under test: "History placeholder". */
function Placeholder() {
  const route = useRoute();
  return <Text>{`${route.name} placeholder`}</Text>;
}

/** Renders `screen` as route `name` in a stack whose other routes are placeholders. */
export function renderScreen(name: RootScreenName, screen: ComponentType) {
  return render(
    <TestProviders>
      <Stack.Navigator initialRouteName={name}>
        {ROUTES.map((route) => (
          <Stack.Screen
            key={route}
            name={route}
            component={route === name ? screen : Placeholder}
          />
        ))}
      </Stack.Navigator>
    </TestProviders>,
  );
}
