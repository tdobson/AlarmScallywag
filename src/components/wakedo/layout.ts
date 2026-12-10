/**
 * @fileoverview Responsive layout for the Wakedo clock face. Wide containers get the original
 * 800 x 424 layout scaled to fit (letterboxed in #141518, like main.qml centring Wakedo in its
 * window). Tall containers (phones held upright) get a stacked layout with the same art.
 *
 * Ported from EvilAlarm's qml/main.qml and Wakedo.qml (the Wakedo interface), Copyright (C) 2011
 * Olli Savolainen, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { ARTBOARD, CLOCK, CORNER, TIME_TEXT } from './geometry';

export type WakedoLayoutMode = 'landscape' | 'portrait';

export interface Size {
  width: number;
  height: number;
}

export interface ArtboardFit {
  scale: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Wider than this (width / height) and the original side-by-side layout is used. */
export const LANDSCAPE_MIN_ASPECT = 1.2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function layoutMode(size: Size): WakedoLayoutMode {
  return size.width >= size.height * LANDSCAPE_MIN_ASPECT ? 'landscape' : 'portrait';
}

/** The artboard scaled to fit inside `size` and centred. */
export function fitArtboard(size: Size): ArtboardFit {
  const scale = Math.max(
    0.05,
    Math.min(size.width / ARTBOARD.width, size.height / ARTBOARD.height),
  );
  const width = ARTBOARD.width * scale;
  const height = ARTBOARD.height * scale;
  return {
    scale,
    width,
    height,
    left: (size.width - width) / 2,
    top: (size.height - height) / 2,
  };
}

/** The page corner on a portrait face: about the original size on a phone. */
export function portraitCornerScale(size: Size): number {
  return clamp((Math.min(size.width, size.height) / ARTBOARD.height) * 0.9, 0.5, 1.25);
}

/** Portrait front: the clock as big as fits, the time text centred under it. */
export const FRONT_PORTRAIT = {
  margin: 16,
  /** The widest centred line: the Wakedo icon plus "Alarm at 07:30". */
  textContentWidth: 340,
  /** The time text should not grow bigger (relative to the art) than the clock. */
  maxTextToClock: 1,
  /** How much of the corner's height the content keeps clear of. */
  cornerClearance: 0.6,
} as const;

export interface FrontPortraitMetrics {
  clockScale: number;
  textScale: number;
  cornerScale: number;
}

export function frontPortraitMetrics(size: Size): FrontPortraitMetrics {
  const { margin, textContentWidth, maxTextToClock, cornerClearance } = FRONT_PORTRAIT;
  const cornerScale = portraitCornerScale(size);
  const innerWidth = Math.max(1, size.width - 2 * margin);
  const available = Math.max(
    1,
    size.height - 2 * margin - CORNER.height * cornerScale * cornerClearance,
  );
  const textByWidth = innerWidth / textContentWidth;
  const clockByWidth = innerWidth / CLOCK.width;
  let clockScale = Math.min(
    clockByWidth,
    (available - TIME_TEXT.height * textByWidth) / CLOCK.height,
  );
  let textScale = textByWidth;
  if (textScale > clockScale * maxTextToClock) {
    clockScale = Math.min(
      clockByWidth,
      available / (CLOCK.height + TIME_TEXT.height * maxTextToClock),
    );
    textScale = Math.min(textByWidth, clockScale * maxTextToClock);
  }
  return {
    clockScale: clamp(clockScale, 0.1, 3),
    textScale: clamp(textScale, 0.1, 3),
    cornerScale,
  };
}
