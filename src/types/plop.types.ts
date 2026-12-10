/**
 * @fileoverview Types for Plop, the drop-a-bubble game (new in AlarmScallywag). It shares the
 * Blubbels board: grid[x][y] with x the column and y the row from the top, the same bubbles and
 * the same animation fields.
 */
import type { BubbleColor, Cell, Grid, PoppedBubble } from './blubbels.types';

/** A colour a bubble in the bag can have (never empty). */
export type PlopColor = Exclude<BubbleColor, 0>;

export interface PlopState {
  grid: Grid;
  score: number;
  /** The bubbles still to drop, the waiting one first. Empty when the bag is used up. */
  queue: PlopColor[];
  /** Next bubble id to hand out. */
  nextId: number;
  /** Pop effects in flight (presentation only). */
  popped: PoppedBubble[];
}

/** What dropping the waiting bubble into a column would do. */
export interface DropPreview {
  column: number;
  /** The row it lands in. */
  row: number;
  /** The group of its colour it joins, itself included, before anything pops. */
  joined: Cell[];
  /** Points the drop scores, cascades included. 0 when nothing pops. */
  points: number;
  /** Extra pops caused by bubbles falling into place after the first one (0 for none). */
  cascades: number;
}

export interface DropResult {
  state: PlopState;
  points: number;
  /** Bubbles popped by this drop, cascades included. */
  removed: number;
  cascades: number;
  /** True when the bag is empty or no column has room left. */
  gameOver: boolean;
}

export interface PlopOptions {
  /** When false, nothing moves (tests, reduced motion). Default true. */
  animate?: boolean;
}
