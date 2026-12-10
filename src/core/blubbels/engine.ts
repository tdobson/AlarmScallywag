/**
 * @fileoverview Blubbels rules engine: a pure, immutable port of GameWidget
 * (legacy/maemo/src/modules/blubbels.cpp). No React, no timers, no Math.random:
 * randomness comes in through an Rng so games are reproducible in tests.
 *
 * STUB: signatures are the contract. Implement every function, keep the signatures.
 */
import type {
  BlubbelsOptions,
  BlubbelsState,
  Cell,
  Grid,
  PopResult,
  Rng,
} from '@/types/blubbels.types';

/** A line segment in cell-edge coordinates (0..GRID_SIZE on both axes). */
export interface EdgeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** restart(): a full grid of random bubbles that slide in from the left (when animating). */
export function newGame(_rng: Rng, _options?: BlubbelsOptions): BlubbelsState {
  throw new Error('not implemented');
}

/** getConnectedBubbles(): every same-colour bubble 4-connected to `cell`, including it. [] if empty. */
export function findCluster(_grid: Grid, _cell: Cell): Cell[] {
  throw new Error('not implemented');
}

/** The selection the UI shows for `cell`: the cluster if it has 2 or more bubbles, else []. */
export function selectionAt(_grid: Grid, _cell: Cell): Cell[] {
  throw new Error('not implemented');
}

/**
 * mouseReleaseEvent() + compressBubbles() + checkGameOver(): pop the cluster at `cell`.
 * Scores n*n, saves one undo level, applies gravity, closes empty columns by sliding
 * columns right and adding a random column at x = 0, and reports game over.
 * A tap on a single bubble or an empty cell returns the state unchanged with removed = 0.
 */
export function popAt(
  _state: BlubbelsState,
  _cell: Cell,
  _rng: Rng,
  _options?: BlubbelsOptions,
): PopResult {
  throw new Error('not implemented');
}

/** True while at least one cluster of 2 or more exists. */
export function hasMoves(_grid: Grid): boolean {
  throw new Error('not implemented');
}

/** undo(): restore the previous grid and score, with the reverse animation. No-op if undo is null. */
export function undoMove(_state: BlubbelsState, _options?: BlubbelsOptions): BlubbelsState {
  throw new Error('not implemented');
}

/**
 * animationStep(), made frame-rate independent: advance offsets, speeds, scale steps and
 * pop effects by `dtMs`. Must match the original 50 ms tick curve when dtMs = 50.
 * Returns the same object when nothing is animating.
 */
export function advanceAnimations(_state: BlubbelsState, _dtMs: number): BlubbelsState {
  throw new Error('not implemented');
}

export function isAnimating(_state: BlubbelsState): boolean {
  throw new Error('not implemented');
}

/** The dotted outline around a selection (paintEvent), as cell-edge segments. */
export function selectionOutline(_grid: Grid, _selection: Cell[]): EdgeSegment[] {
  throw new Error('not implemented');
}

/** Drawn size factor for a scale step: (1 - step / NUM_SCALE_STEPS)^2. */
export function bubbleScale(_scaleStep: number): number {
  throw new Error('not implemented');
}
