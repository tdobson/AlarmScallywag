/**
 * @fileoverview The app's screens in a native stack. While an alarm session exists (ringing, or
 * dismissed but not yet closed) the stack contains only the Ring screen: the other screens are
 * not mounted, so there is no way back to them, and the swipe-back gesture is off. The alarm
 * editor's draft (AlarmDraftProvider) sits around the stack, so the screens the editor opens can
 * work on it.
 */
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { APP_NAME } from '@/constants/brand';
import AboutScreen from '@/screens/AboutScreen';
import AlarmEditorScreen from '@/screens/AlarmEditorScreen';
import AlarmTypeScreen from '@/screens/AlarmTypeScreen';
import { AlarmDraftProvider } from '@/screens/alarm-editor/AlarmDraftProvider';
import HistoryScreen from '@/screens/HistoryScreen';
import HomeScreen from '@/screens/HomeScreen';
import PlayScreen from '@/screens/PlayScreen';
import PlopScreen from '@/screens/PlopScreen';
import RingScreen from '@/screens/RingScreen';
import SettingsScreen from '@/screens/SettingsScreen';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { backButtonOptions } from './HeaderBackButton';
import type { RootStackParamList } from './navigation.types';
import { linking, navigationTheme, SCREEN_TITLES } from './navigation-theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

const RING_OPTIONS = {
  headerShown: false,
  gestureEnabled: false,
  animation: 'fade',
  title: SCREEN_TITLES.Ring,
} as const;

function appScreens() {
  return (
    <>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{ headerShown: false, title: APP_NAME }}
      />
      <Stack.Screen
        name="AlarmEditor"
        component={AlarmEditorScreen}
        options={{ title: SCREEN_TITLES.EditAlarm }}
      />
      <Stack.Screen
        name="AlarmType"
        component={AlarmTypeScreen}
        options={{ title: SCREEN_TITLES.AlarmType }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: SCREEN_TITLES.Settings }}
      />
      <Stack.Screen
        name="History"
        component={HistoryScreen}
        options={{ title: SCREEN_TITLES.History }}
      />
      <Stack.Screen name="About" component={AboutScreen} options={{ title: SCREEN_TITLES.About }} />
      <Stack.Screen name="Play" component={PlayScreen} options={{ title: SCREEN_TITLES.Play }} />
      <Stack.Screen name="Plop" component={PlopScreen} options={{ title: SCREEN_TITLES.Plop }} />
    </>
  );
}

/** The stack itself, for tests that bring their own NavigationContainer. */
export function RootStack() {
  const { session } = useAlarmSession();
  return (
    <AlarmDraftProvider>
      <Stack.Navigator screenOptions={({ navigation }) => backButtonOptions(navigation.goBack)}>
        {session === null ? (
          appScreens()
        ) : (
          <Stack.Screen name="Ring" component={RingScreen} options={RING_OPTIONS} />
        )}
      </Stack.Navigator>
    </AlarmDraftProvider>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer theme={navigationTheme} linking={linking}>
      <RootStack />
    </NavigationContainer>
  );
}
