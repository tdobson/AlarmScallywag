/**
 * @fileoverview React Navigation's dark theme in the app's colours, the web links and the screen
 * titles.
 */
import { DarkTheme, type LinkingOptions, type Theme } from '@react-navigation/native';
import { APP_NAME, APP_SCHEME } from '@/constants/brand';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { RootStackParamList } from './navigation.types';

export const navigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: WAKEDO_COLORS.accent,
    background: WAKEDO_COLORS.background,
    card: WAKEDO_COLORS.surface,
    text: WAKEDO_COLORS.timeText,
    border: '#44444a',
    notification: WAKEDO_COLORS.alarmRed,
  },
};

/**
 * '/', '/alarm' (a new alarm), '/alarm/<id>', '/alarm-type', '/settings', '/history', '/about',
 * '/play', '/plop' on the web.
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [`${APP_SCHEME}://`],
  config: {
    screens: {
      Home: '',
      AlarmEditor: 'alarm/:alarmId?',
      AlarmType: 'alarm-type',
      Settings: 'settings',
      History: 'history',
      About: 'about',
      Play: 'play',
      Plop: 'plop',
      Ring: 'ring',
    },
  },
};

export const SCREEN_TITLES = {
  AddAlarm: 'Add alarm',
  EditAlarm: 'Edit alarm',
  AlarmType: 'Alarm type',
  /** Alarm type opened from Settings: the type of new alarms and of Test alarm. */
  DefaultAlarmType: 'Default alarm type',
  Settings: 'Settings',
  History: 'Previous times',
  About: `About ${APP_NAME}`,
  Play: 'Blubbels',
  Plop: 'Plop',
  /** Also the browser tab's title while it rings, so it stands out among other tabs. */
  Ring: `Alarm! ${APP_NAME}`,
} as const;
