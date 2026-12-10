/**
 * @fileoverview Positions and sizes of the Wakedo pieces, in the original 800 x 424 artboard
 * pixels, copied from legacy/maemo/qml/*.qml. Components multiply them by their `scale`.
 *
 * Ported from EvilAlarm's qml/*.qml (the Wakedo interface), Copyright (C) 2011 Olli Savolainen,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Platform } from 'react-native';

/** main.qml / Wakedo.qml: the N900 screen the art was drawn for. */
export const ARTBOARD = { width: 800, height: 424 } as const;

export interface HandSpec {
  /** Image position inside the clock box. */
  x: number;
  y: number;
  /** Rotation origin inside the image. */
  originX: number;
  originY: number;
}

/** Clock2.qml: a 320 x 424 box at x 30 in TimeDisplay. Hands in declaration (paint) order. */
export const CLOCK = {
  x: 30,
  y: 0,
  width: 320,
  height: 424,
  second: { x: 157.5, y: 170, originX: 2.5, originY: 80 },
  hour: { x: 154.5, y: 164, originX: 5, originY: 85 },
  minute: { x: 156.5, y: 141, originX: 5, originY: 107 },
  alarm: { x: 157.5, y: 170, originX: 2.5, originY: 80 },
} as const satisfies Record<string, number | HandSpec>;

/** TimeText.qml inside TimeDisplay.qml. */
export const TIME_TEXT = {
  x: 379,
  y: 97,
  width: 420,
  height: 177,
  time: { x: 10, y: 0, fontSize: 100 },
  noAlarm: { x: 15, y: 130, fontSize: 30 },
  alarmRow: { x: 15, y: 113, height: 64, textX: 80, fontSize: 30 },
} as const;

/** TimeDisplayCorner.qml. */
export const CORNER = {
  width: 240,
  height: 150,
  bell: { x: 160, y: 67 },
} as const;

/** Animated's native driver does not exist on web (react-native-web falls back with a warning). */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Text drawn on the art keeps its size: system font scaling would push it off the images.
 * Not selectable, so tapping the art with a mouse does not select text.
 */
export const ART_TEXT_PROPS = { allowFontScaling: false, selectable: false } as const;

/** Qt's Text.Raised: the same text in styleColor, one pixel lower, underneath. */
export function raisedShadow(color: string, scale: number) {
  return {
    textShadowColor: color,
    textShadowOffset: { width: 0, height: Math.max(1, scale) },
    textShadowRadius: 1,
  };
}
