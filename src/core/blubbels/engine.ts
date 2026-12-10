/**
 * @fileoverview Blubbels rules engine: a pure, immutable port of GameWidget
 * (legacy/maemo/src/modules/blubbels.cpp). No React, no timers, no Math.random:
 * randomness comes in through an Rng so games are reproducible in tests.
 *
 * Every function returns new objects and never changes its arguments. Bubbles that do not
 * change keep their identity, so the UI can skip them. Empty cells have color 0 and id 0.
 * The internals live next to this file: compress.ts (gravity and columns), animation.ts
 * (the tick curve) and undo.ts (the reverse animation).
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { ANIMATION, GRID_SIZE, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type {
  BlubbelsOptions,
  BlubbelsState,
  Bubble,
  Cell,
  Grid,
  PoppedBubble,
  PopResult,
  Rng,
} from '@/types/blubbels.types';
import { advanceBubble, advancePopped, bubbleIsAnimating, tickCurve } from './animation';
import { compressBubbles } from './compress';
import { createBubble, emptyBubble, type IdCounter, isInside, mapGridShared } from './grid';
import { randomColor } from './rng';
import { restingGrid, reverseAnimation } from './undo';

/** A line segment in cell-edge coordinates (0..GRID_SIZE on both axes). */
export interface EdgeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** How far left a new game's bubbles start: the width of the grid plus half a cell. */
const SLIDE_IN_OFFSET = GRID_SIZE + 0.5;
/** The smallest scale step, where popped-and-undone and newly added bubbles grow from. */
const GROW_FROM = NUM_SCALE_STEPS - 1;

const NEIGHBOURS: readonly Cell[] = [
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];

function animateOption(options: BlubbelsOptions | undefined): boolean {
  return options?.animate ?? true;
}

/** restart(): a full grid of random bubbles that slide in from the left (when animating). */
export function newGame(rng: Rng, options?: BlubbelsOptions): BlubbelsState {
  const animate = animateOption(options);
  const ids: IdCounter = { next: 1 };
  const grid = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => {
      const bubble = createBubble(randomColor(rng), ids);
      return animate
        ? { ...bubble, xOffset: SLIDE_IN_OFFSET, xSpeed: ANIMATION.INITIAL_SPEED }
        : bubble;
    }),
  );
  return { grid, score: 0, undo: null, nextId: ids.next, popped: [] };
}

/** getConnectedBubbles(): every same-colour bubble 4-connected to `cell`, including it. [] if empty. */
export function findCluster(grid: Grid, cell: Cell): Cell[] {
  if (!isInside(cell)) return [];
  const color = grid[cell.x][cell.y].color;
  if (color === 0) return [];

  const key = (x: number, y: number) => y * GRID_SIZE + x;
  const seen = new Set<number>([key(cell.x, cell.y)]);
  const cluster: Cell[] = [];
  const stack: Cell[] = [{ x: cell.x, y: cell.y }];
  for (let current = stack.pop(); current !== undefined; current = stack.pop()) {
    cluster.push(current);
    for (const step of NEIGHBOURS) {
      const next = { x: current.x + step.x, y: current.y + step.y };
      if (
        isInside(next) &&
        !seen.has(key(next.x, next.y)) &&
        grid[next.x][next.y].color === color
      ) {
        seen.add(key(next.x, next.y));
        stack.push(next);
      }
    }
  }
  return cluster;
}

/** The selection the UI shows for `cell`: the cluster if it has 2 or more bubbles, else []. */
export function selectionAt(grid: Grid, cell: Cell): Cell[] {
  const cluster = findCluster(grid, cell);
  return cluster.length >= 2 ? cluster : [];
}

/** A copy of the grid with the given cells replaced. Only the touched columns are copied. */
function replaceCells(grid: Grid, cells: Cell[], replace: (bubble: Bubble) => Bubble): Grid {
  const next = grid.slice();
  for (const { x, y } of cells) {
    if (next[x] === grid[x]) next[x] = grid[x].slice();
    next[x][y] = replace(grid[x][y]);
  }
  return next;
}

function toPopped(grid: Grid, { x, y }: Cell): PoppedBubble {
  const { id, color } = grid[x][y];
  return { id, color, x, y, progress: 0 };
}

/**
 * mouseReleaseEvent() + compressBubbles() + checkGameOver(): pop the cluster at `cell`.
 * Scores n*n, saves one undo level, applies gravity, closes empty columns by sliding
 * columns right and adding a random column at x = 0, and reports game over.
 * A tap on a single bubble or an empty cell returns the state unchanged with removed = 0.
 * Starting the next game after game over is up to the caller (the C++ called restart()).
 */
export function popAt(
  state: BlubbelsState,
  cell: Cell,
  rng: Rng,
  options?: BlubbelsOptions,
): PopResult {
  const cluster = selectionAt(state.grid, cell);
  if (cluster.length === 0) {
    return { state, removed: 0, points: 0, gameOver: false };
  }
  const animate = animateOption(options);
  const ids: IdCounter = { next: state.nextId };
  const grid = compressBubbles(replaceCells(state.grid, cluster, emptyBubble), rng, animate, ids);
  // The backup: popped bubbles grow back in if the move is undone.
  const saved = animate
    ? replaceCells(state.grid, cluster, (bubble) => ({ ...bubble, scaleStep: GROW_FROM }))
    : state.grid;
  const points = cluster.length * cluster.length;
  const popped = animate
    ? [...state.popped, ...cluster.map((c) => toPopped(state.grid, c))]
    : state.popped;
  return {
    state: {
      grid,
      score: state.score + points,
      undo: { grid: saved, score: state.score },
      nextId: ids.next,
      popped,
    },
    removed: cluster.length,
    points,
    gameOver: !hasMoves(grid),
  };
}

function pairsWithNeighbour(grid: Grid, x: number, y: number): boolean {
  const color = grid[x][y].color;
  if (color === 0) return false;
  const right = x + 1 < GRID_SIZE && grid[x + 1][y].color === color;
  const below = y + 1 < GRID_SIZE && grid[x][y + 1].color === color;
  return right || below;
}

/** True while at least one cluster of 2 or more exists. */
export function hasMoves(grid: Grid): boolean {
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (pairsWithNeighbour(grid, x, y)) return true;
    }
  }
  return false;
}

/** undo(): restore the previous grid and score, with the reverse animation. No-op if undo is null. */
export function undoMove(state: BlubbelsState, options?: BlubbelsOptions): BlubbelsState {
  if (state.undo === null) return state;
  const grid = animateOption(options)
    ? reverseAnimation(state.undo.grid, state.grid)
    : restingGrid(state.undo.grid);
  const restored = new Set(grid.flat().map((bubble) => bubble.id));
  return {
    ...state,
    grid,
    score: state.undo.score,
    undo: null,
    popped: state.popped.filter((effect) => !restored.has(effect.id)),
  };
}

/** The part of a game state that animates. Plop shares the board, so it uses these too. */
export interface AnimatedBoard {
  grid: Grid;
  popped: PoppedBubble[];
}

/**
 * animationStep(), made frame-rate independent: advance offsets, speeds, scale steps and
 * pop effects by `dtMs`. Must match the original 50 ms tick curve when dtMs = 50.
 * Returns the same object when nothing is animating.
 */
export function advanceAnimations<S extends AnimatedBoard>(state: S, dtMs: number): S {
  if (!(dtMs > 0) || !isAnimating(state)) return state;
  const curve = tickCurve(dtMs);
  return {
    ...state,
    grid: mapGridShared(state.grid, (bubble) => advanceBubble(bubble, curve)),
    popped: advancePopped(state.popped, dtMs),
  };
}

export function isAnimating(state: AnimatedBoard): boolean {
  return state.popped.length > 0 || state.grid.some((column) => column.some(bubbleIsAnimating));
}

/** The four edges of one selected cell that face the grid border or another colour. */
function cellEdges(
  x: number,
  y: number,
  differs: (x: number, y: number) => boolean,
): EdgeSegment[] {
  const edges: EdgeSegment[] = [];
  if (differs(x - 1, y)) edges.push({ x1: x, y1: y, x2: x, y2: y + 1 });
  if (differs(x + 1, y)) edges.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1 });
  if (differs(x, y - 1)) edges.push({ x1: x, y1: y, x2: x + 1, y2: y });
  if (differs(x, y + 1)) edges.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1 });
  return edges;
}

/**
 * The dotted outline around a selection (paintEvent), as cell-edge segments: for each selected
 * cell, the edges whose neighbour is outside the grid or has another colour. Like paintEvent,
 * a selection of fewer than two bubbles has no outline.
 */
export function selectionOutline(grid: Grid, selection: Cell[]): EdgeSegment[] {
  if (selection.length < 2 || !isInside(selection[0])) return [];
  const color = grid[selection[0].x][selection[0].y].color;
  if (color === 0) return [];
  const differs = (x: number, y: number) => !isInside({ x, y }) || grid[x][y].color !== color;
  return selection.filter(isInside).flatMap(({ x, y }) => cellEdges(x, y, differs));
}

/** Drawn size factor for a scale step: (1 - step / NUM_SCALE_STEPS)^2, step clamped to the range. */
export function bubbleScale(scaleStep: number): number {
  const step = Math.min(NUM_SCALE_STEPS, Math.max(0, scaleStep));
  const factor = 1 - step / NUM_SCALE_STEPS;
  return factor * factor;
}
