/**
 * @fileoverview Types for the Blubbels bubble game, ported from
 * legacy/maemo/src/modules/blubbels.{h,cpp}.
 *
 * Coordinates follow the original: grid[x][y], x is the column (0 = left),
 * y is the row (0 = top). Gravity pulls bubbles down (towards y = GRID_SIZE - 1),
 * empty columns are closed up by sliding columns to the RIGHT, and a fresh
 * random column arrives at x = 0 on the left.
 *
 * Ported from EvilAlarm's src/modules/blubbels.h and blubbels.cpp, Copyright (C) 2007-2010
 * Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/** 0 means empty. 1..5 are the five bubble colours (green, blue, red, orange, grey). */
export type BubbleColor = 0 | 1 | 2 | 3 | 4 | 5;

/** One grid cell. The animation fields mirror the C++ Bubble struct. */
export interface Bubble {
  color: BubbleColor;
  /** Unique per bubble within a game; used for React keys and the undo animation. */
  id: number;
  /** Drawn displacement in grid units in the NEGATIVE x direction (0 = at rest). */
  xOffset: number;
  /** Drawn displacement in grid units in the NEGATIVE y direction (0 = at rest). */
  yOffset: number;
  /** Grid units per 50 ms tick; multiplied by 1.7 every tick (see ANIMATION in constants). */
  xSpeed: number;
  ySpeed: number;
  /**
   * Grow-in animation. 0 = full size, NUM_SCALE_STEPS - 1 = smallest.
   * Counts down by one per 50 ms tick. Fractional values are allowed for smooth frames.
   * Drawn diameter = (1 - scaleStep / NUM_SCALE_STEPS)^2 * full diameter.
   */
  scaleStep: number;
}

export interface Cell {
  x: number;
  y: number;
}

/** grid[x][y]; always GRID_SIZE x GRID_SIZE. */
export type Grid = Bubble[][];

/** A bubble that was just popped, kept briefly so the UI can play a pop effect. */
export interface PoppedBubble {
  id: number;
  color: BubbleColor;
  x: number;
  y: number;
  /** 0 when created, rises to 1 when the effect is finished. */
  progress: number;
}

export interface BlubbelsState {
  grid: Grid;
  score: number;
  /** One level of undo, as in the original (old_grid / oldscore). null when undo is unavailable. */
  undo: { grid: Grid; score: number } | null;
  /** Next bubble id to hand out. */
  nextId: number;
  /** Pop effects in flight (presentation only, never affects the rules). */
  popped: PoppedBubble[];
}

/** Random source in [0, 1). Inject a seeded one in tests. */
export type Rng = () => number;

export interface PopResult {
  state: BlubbelsState;
  /** Number of bubbles removed (0 if the tap was not on a cluster of 2 or more). */
  removed: number;
  /** removed * removed */
  points: number;
  /** True when no cluster of 2 or more remains after the move. */
  gameOver: boolean;
}

export interface BlubbelsOptions {
  /** When false, no offsets/scale animations are set (tests, reduced motion). Default true. */
  animate?: boolean;
}
