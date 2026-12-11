/**
 * @fileoverview The app's colours and the React Native Paper MD3 dark theme built from them. The
 * palette is that of the original's Wakedo UI (legacy/maemo/qml/*.qml), hence the name: the
 * Wakedo clock face itself is no longer in the app, but its dark greys, its yellow and its red
 * are still the app's look.
 *
 * The Wakedo colours come from EvilAlarm's qml/*.qml (the Wakedo interface), Copyright (C) 2011
 * Olli Savolainen, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { MD3DarkTheme, type MD3Theme } from 'react-native-paper';

/** Every colour the Wakedo QML uses, by role. */
export const WAKEDO_COLORS = {
  /** main.qml window colour, shown around the 800 x 424 artboard. */
  background: '#141518',
  /** The body of plain-bg.png below its lit top edge. */
  surface: '#232225',
  /** plain-bg.png at the very top (the lit edge). */
  surfaceTop: '#4d4e56',
  /** TimeText.qml currentTime. */
  timeText: '#dddddd',
  /** Text.Raised styleColor "grey" (Qt's grey is #808080). */
  timeTextRaised: '#808080',
  /** "Alarm at 07:30". */
  alarmText: '#c4c4c4',
  /** "No alarm" (and "Until alarm:", the "Previous alarms >" links in the original). */
  dimText: '#777777',
  /** "Alarm time:", "Alarm:", "Ok!" in the original; quiet labels and icons on the art here. */
  label: '#aaaaaa',
  /** The yellow of the Wakedo icon. */
  accent: '#c8c95e',
  /** The red alarm hand and the red tick in the Wakedo icon. */
  alarmRed: '#fd6060',
} as const;

/** React Native Paper theme for every screen and dialog. */
export const paperTheme: MD3Theme = {
  ...MD3DarkTheme,
  dark: true,
  colors: {
    ...MD3DarkTheme.colors,
    primary: WAKEDO_COLORS.accent,
    onPrimary: '#1c1d00',
    primaryContainer: '#4a4b10',
    onPrimaryContainer: '#e6e79a',
    secondary: WAKEDO_COLORS.alarmText,
    onSecondary: '#1a1a1c',
    secondaryContainer: '#3a3a3e',
    onSecondaryContainer: WAKEDO_COLORS.timeText,
    tertiary: WAKEDO_COLORS.alarmRed,
    onTertiary: '#3a0606',
    tertiaryContainer: '#6b1a1a',
    onTertiaryContainer: '#ffdad6',
    background: WAKEDO_COLORS.background,
    onBackground: WAKEDO_COLORS.timeText,
    surface: WAKEDO_COLORS.surface,
    onSurface: WAKEDO_COLORS.timeText,
    surfaceVariant: '#303035',
    onSurfaceVariant: WAKEDO_COLORS.label,
    outline: WAKEDO_COLORS.dimText,
    outlineVariant: '#44444a',
    elevation: {
      level0: 'transparent',
      level1: '#1c1d21',
      level2: '#212227',
      level3: '#26272c',
      level4: '#28292e',
      level5: '#2b2c32',
    },
  },
};
