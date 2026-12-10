/**
 * @fileoverview The board's typeface: QFont("Courier"), bold, as in paintEvent. Monospace
 * fallbacks for platforms without Courier (Android has no Courier, so it gets its monospace).
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Platform } from 'react-native';

export const BOARD_FONT = Platform.select({
  web: '"Courier New", Courier, monospace',
  default: 'monospace',
});
