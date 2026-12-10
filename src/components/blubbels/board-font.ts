/**
 * @fileoverview The board's typeface: QFont("Courier"), bold, as in paintEvent. Monospace
 * fallbacks for platforms without Courier (Android has no Courier, so it gets its monospace).
 */
import { Platform } from 'react-native';

export const BOARD_FONT = Platform.select({
  web: '"Courier New", Courier, monospace',
  default: 'monospace',
});
