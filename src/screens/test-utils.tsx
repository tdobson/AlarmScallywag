/**
 * @fileoverview Test helpers for the screens: a fake AppStateValue with jest.fn actions, and a
 * render that puts a screen in a real native stack with Paper, safe areas and the alarm editor's
 * draft around it. Other routes are placeholders that show "<Name> placeholder", so tests can see
 * where a screen went.
 *
 * Tests mock the state hooks themselves (jest.mock is hoisted per file):
 *   jest.mock('@/state/AppStateProvider', () => ({ useAppState: jest.fn() }));
 */
import {
  createNavigationContainerRef,
  type InitialState,
  NavigationContainer,
  useRoute,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Calendar } from 'expo-localization';
import type { ComponentType } from 'react';
import { Text } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from '@/constants/theme';
import { defaultAppData } from '@/core/alarm/settings';
import { timeKey } from '@/core/alarm/time';
import type { RootScreenName, RootStackParamList } from '@/navigation/navigation.types';
import { navigationTheme } from '@/navigation/navigation-theme';
import { AlarmDraftProvider, useAlarmDraft } from '@/screens/alarm-editor/AlarmDraftProvider';
import type { EditorDraft } from '@/screens/alarm-editor/editor-draft';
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

/**
 * The navigation container of the last render, for what the screen cannot show itself: the header
 * title (testNavigation.getCurrentOptions()), and going back as the header's arrow would.
 */
export const testNavigation = createNavigationContainerRef<RootStackParamList>();

interface TestProvidersProps {
  children: React.ReactNode;
  /** An alarm editor draft that is already open (as when the editor opened this screen). */
  draft?: EditorDraft | null;
  initialState?: InitialState;
}

/** Paper, safe areas, a navigation container and the editor's draft, as the app sets them up. */
export function TestProviders({ children, draft = null, initialState }: TestProvidersProps) {
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme} settings={PAPER_TEST_SETTINGS}>
        <NavigationContainer
          ref={testNavigation}
          theme={navigationTheme}
          initialState={initialState}
        >
          <AlarmDraftProvider initialDraft={draft}>{children}</AlarmDraftProvider>
        </NavigationContainer>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const Stack = createNativeStackNavigator<RootStackParamList>();

const ROUTES: readonly RootScreenName[] = [
  'Home',
  'AlarmEditor',
  'AlarmType',
  'Settings',
  'History',
  'About',
  'Play',
  'Plop',
];

/**
 * Stands in for every route but the one under test: "History placeholder", then its params and
 * the editor's draft if there are any ("Draft 06:45 normal").
 */
function Placeholder() {
  const route = useRoute();
  const { draft } = useAlarmDraft();
  return (
    <>
      <Text>{`${route.name} placeholder`}</Text>
      {route.params === undefined ? null : (
        <Text testID="placeholder-params">{JSON.stringify(route.params)}</Text>
      )}
      {draft === null ? null : (
        <Text testID="placeholder-draft">{`Draft ${timeKey(draft.time)} ${draft.module}`}</Text>
      )}
    </>
  );
}

export interface RenderScreenOptions {
  /** The params the screen's route starts with. */
  params?: object;
  /** Routes under the screen in the stack, so it can go back to them (placeholders). */
  below?: readonly RootScreenName[];
  draft?: EditorDraft | null;
}

/** Renders `screen` as route `name` in a stack whose other routes are placeholders. */
export function renderScreen(
  name: RootScreenName,
  screen: ComponentType,
  { params, below = [], draft = null }: RenderScreenOptions = {},
) {
  const initialState: InitialState = {
    index: below.length,
    routes: [...below.map((route) => ({ name: route })), { name, params }],
  };
  return render(
    <TestProviders draft={draft} initialState={initialState}>
      <Stack.Navigator>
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

/**
 * What a mocked expo-localization's useCalendars reports: the clock format, and the first day of
 * the week as Android counts it (1 is Sunday, 2 Monday).
 */
export function localeCalendar(
  uses24hourClock: boolean | null = true,
  firstWeekday: Calendar['firstWeekday'] = 2,
): [Calendar] {
  return [{ calendar: null, timeZone: 'Europe/London', uses24hourClock, firstWeekday }];
}

/**
 * Fakes only Date (timers keep running for navigation and Paper), so text that depends on the
 * day reads the same whenever the test runs. Undo with jest.useRealTimers().
 */
export function fixDate(now: Date): void {
  jest.useFakeTimers({
    now,
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'hrtime',
      'performance',
    ],
  });
}

/**
 * Changes a numeric setting as a user would: opens its row's dialog, presses plus or minus
 * `times` times, then OK.
 */
export async function stepNumberSetting(
  testID: string,
  button: 'plus' | 'minus',
  times = 1,
): Promise<void> {
  fireEvent.press(screen.getByTestId(testID));
  const step = await screen.findByTestId(`${testID}-dialog-${button}`);
  for (let i = 0; i < times; i++) {
    fireEvent.press(step);
  }
  fireEvent.press(screen.getByTestId(`${testID}-dialog-ok`));
}
