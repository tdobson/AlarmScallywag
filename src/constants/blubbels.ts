/**
 * @fileoverview Blubbels constants, kept identical to the original C++ where it matters.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/** const static int grid_size = 11; */
export const GRID_SIZE = 11;
/** const static int num_colors = 5; */
export const NUM_COLORS = 5;
/** const static int num_scale_steps = 10; */
export const NUM_SCALE_STEPS = 10;

export const ANIMATION = {
  /** The original QTimer interval: one animation tick every 50 ms. */
  TICK_MS: 50,
  /** const float initial_speed = 0.07; grid units per tick. */
  INITIAL_SPEED: 0.07,
  /** speed *= 1.7 every tick, so moves accelerate. */
  ACCELERATION: 1.7,
  /** Duration of the (new) pop effect for removed bubbles. */
  POP_MS: 220,
} as const;

/**
 * Bubble colours from bubbleColor[] in blubbels.cpp: Qt::green, Qt::blue, Qt::red,
 * QColor(255,180,0), Qt::gray. Index 0 is "empty" and never drawn.
 * `dark` is color.darker(700), i.e. each channel divided by 7.
 */
export const BUBBLE_COLORS = [
  { base: '#ffffff', dark: '#242424', text: '#ffffff' },
  { base: '#00ff00', dark: '#002400', text: '#00ff00' },
  { base: '#0000ff', dark: '#000024', text: '#8080ff' },
  { base: '#ff0000', dark: '#240000', text: '#ff0000' },
  { base: '#ffb400', dark: '#241a00', text: '#ffb400' },
  { base: '#a0a0a4', dark: '#171717', text: '#a0a0a4' },
] as const;
