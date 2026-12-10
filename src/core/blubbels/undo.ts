/**
 * @fileoverview The reverse animation for undo(). Internal: undoMove in engine.ts uses it.
 *
 * Deviation from the C++: undo() guessed which columns had moved with a column-by-column
 * heuristic (its own TODO says it only handled up to two new columns). Every bubble has an id,
 * so here each bubble that is still on the board simply starts from where it is drawn now and
 * travels back to its old cell. Bubbles the move popped are not on the board; they keep the
 * grow-back scale step popAt saved for them. Bubbles the move added just disappear, as before.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import type { Bubble, Cell, Grid } from '@/types/blubbels.types';
import { atRest, launchSpeed } from './grid';

interface Placed extends Cell {
  bubble: Bubble;
}

interface Axis {
  offset: number;
  speed: number;
}

/** Where every non-empty bubble is, by id. */
function placeById(grid: Grid): Map<number, Placed> {
  const placed = new Map<number, Placed>();
  grid.forEach((column, x) => {
    column.forEach((bubble, y) => {
      if (bubble.color !== 0) placed.set(bubble.id, { x, y, bubble });
    });
  });
  return placed;
}

/**
 * One axis. Drawn position = cell - offset, so to be drawn where it is now (current cell minus
 * its current offset) the restored bubble needs offset = restoredCell - currentCell + currentOffset.
 * A bubble that stays in the same row or column keeps whatever motion it had.
 */
function backAxis(restored: number, current: number, offset: number, speed: number): Axis {
  if (restored === current) return { offset, speed };
  const back = restored - current + offset;
  return { offset: back, speed: launchSpeed(back) };
}

function returning(saved: Bubble, x: number, y: number, now: Placed | undefined): Bubble {
  if (saved.color === 0) return saved;
  if (now === undefined) {
    return { ...saved, xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0 };
  }
  const xAxis = backAxis(x, now.x, now.bubble.xOffset, now.bubble.xSpeed);
  const yAxis = backAxis(y, now.y, now.bubble.yOffset, now.bubble.ySpeed);
  return {
    ...saved,
    xOffset: xAxis.offset,
    xSpeed: xAxis.speed,
    yOffset: yAxis.offset,
    ySpeed: yAxis.speed,
    scaleStep: now.bubble.scaleStep,
  };
}

/** The saved grid, with every bubble set up to move back from where it is drawn in `current`. */
export function reverseAnimation(saved: Grid, current: Grid): Grid {
  const now = placeById(current);
  return saved.map((column, x) =>
    column.map((bubble, y) => returning(bubble, x, y, now.get(bubble.id))),
  );
}

/** The saved grid with no animation at all. */
export function restingGrid(saved: Grid): Grid {
  return saved.map((column) => column.map(atRest));
}
