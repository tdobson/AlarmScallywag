/**
 * @fileoverview Small grid helpers shared by the Blubbels engine modules. Internal: the public
 * API is in engine.ts. Bubbles are treated as immutable values: helpers return new objects
 * and never change the ones they are given.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { ANIMATION, GRID_SIZE } from '@/constants/blubbels';
import type { Bubble, BubbleColor, Cell, Grid } from '@/types/blubbels.types';

/** Hands out bubble ids during one engine call. Local and mutable on purpose. */
export interface IdCounter {
  next: number;
}

/** An empty cell. Empty cells carry id 0 and never animate. */
export function emptyBubble(): Bubble {
  return { color: 0, id: 0, xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0, scaleStep: 0 };
}

/** A new bubble at rest with the next id. */
export function createBubble(color: BubbleColor, ids: IdCounter): Bubble {
  const id = ids.next;
  ids.next++;
  return { color, id, xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0, scaleStep: 0 };
}

/** The same bubble with every animation field cleared. */
export function atRest(bubble: Bubble): Bubble {
  return { ...bubble, xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0, scaleStep: 0 };
}

/** True for a whole-number cell inside the grid. */
export function isInside(cell: Cell): boolean {
  return (
    Number.isInteger(cell.x) &&
    Number.isInteger(cell.y) &&
    cell.x >= 0 &&
    cell.x < GRID_SIZE &&
    cell.y >= 0 &&
    cell.y < GRID_SIZE
  );
}

/**
 * The speed a move starts with: INITIAL_SPEED towards zero offset. Positive offsets (drawn
 * left of or above the cell) need a positive speed, negative offsets a negative one.
 */
export function launchSpeed(offset: number): number {
  if (offset > 0) return ANIMATION.INITIAL_SPEED;
  if (offset < 0) return -ANIMATION.INITIAL_SPEED;
  return 0;
}

/** Maps every bubble, reusing a column (and the grid) when nothing in it changed. */
export function mapGridShared(grid: Grid, update: (bubble: Bubble) => Bubble): Grid {
  let changed = false;
  const next = grid.map((column) => {
    const mapped = column.map(update);
    if (mapped.every((bubble, y) => bubble === column[y])) {
      return column;
    }
    changed = true;
    return mapped;
  });
  return changed ? next : grid;
}
