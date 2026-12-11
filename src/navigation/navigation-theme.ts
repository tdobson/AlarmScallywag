/**
 * @fileoverview React Navigation's dark theme in the Wakedo colours, and the web links.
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

/** '/', '/alarm-type', '/settings', '/history', '/about', '/play', '/plop' on the web. */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [`${APP_SCHEME}://`],
  config: {
    screens: {
      Home: '',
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
  AlarmType: 'Alarm type',
  Settings: 'Settings',
  History: 'Previous alarms',
  About: `About ${APP_NAME}`,
  Play: 'Blubbels',
  Plop: 'Plop',
  /** Also the browser tab's title while it rings, so it stands out among other tabs. */
  Ring: `Alarm! ${APP_NAME}`,
} as const;
