/**
 * @fileoverview compressBubbles() from legacy/maemo/src/modules/blubbels.cpp: bubbles fall to
 * fill holes, then every empty column is closed by sliding the columns on its LEFT one step to
 * the right and dropping a new random column in at x = 0. Internal: called by popAt in engine.ts.
 *
 * Two deliberate fixes against the C++ (see AGENTS.md, Faithful port notes):
 * - The gravity loop read grid[x][i - holes] with a negative index; that cell was cleared
 *   straight afterwards, so it is now treated as empty instead of read.
 * - The C++ set yoffset = holes, so a bubble falling through two gaps in one move jumped part
 *   of the way. Offsets now accumulate (+= holes), so it animates the whole distance.
 * Empty cells never get offsets (the C++ gave them some, but nothing was drawn).
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { GRID_SIZE, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type { Bubble, Grid, Rng } from '@/types/blubbels.types';
import { createBubble, emptyBubble, type IdCounter, launchSpeed } from './grid';
import { randomColor, randomInt } from './rng';

/** Gravity, then empty columns closed, exactly in the order of the C++. */
export function compressBubbles(grid: Grid, rng: Rng, animate: boolean, ids: IdCounter): Grid {
  return closeEmptyColumns(applyGravity(grid, animate), rng, animate, ids);
}

/** Lets bubbles in every column fall to fill holes. Columns without holes are reused as is. */
export function applyGravity(grid: Grid, animate: boolean): Grid {
  let changed = false;
  const next = grid.map((column) => {
    const fallen = dropColumn(column, animate);
    changed = changed || fallen !== column;
    return fallen;
  });
  return changed ? next : grid;
}

/**
 * The inner gravity loop of compressBubbles(), scanning one column from the top. A run of empty
 * cells below a bubble is a gap; when the scan meets the next bubble (or the floor) everything
 * above the gap moves down by its size.
 */
function dropColumn(column: Bubble[], animate: boolean): Bubble[] {
  const cells = column.slice();
  let hole = -1;
  let holes = 0;
  let bubbleFound = false;
  let changed = false;
  for (let y = 0; y <= GRID_SIZE; y++) {
    if (y === GRID_SIZE || cells[y].color !== 0) {
      if (holes > 0) {
        closeGap(cells, hole, holes, animate);
        changed = true;
      }
      bubbleFound = true;
      hole = -1;
      holes = 0;
    } else if (bubbleFound) {
      hole = y;
      holes++;
    }
  }
  return changed ? cells : column;
}

/** Moves rows 0..hole-holes down by `holes` and clears the top `holes` rows. Mutates `cells`. */
function closeGap(cells: Bubble[], hole: number, holes: number, animate: boolean): void {
  for (let i = hole; i > 0; i--) {
    const source = i - holes >= 0 ? cells[i - holes] : emptyBubble();
    cells[i] = animate ? fall(source, holes) : source;
  }
  for (let i = 0; i < holes; i++) {
    cells[i] = emptyBubble();
  }
}

function fall(bubble: Bubble, rows: number): Bubble {
  if (bubble.color === 0) return bubble;
  const yOffset = bubble.yOffset + rows;
  return { ...bubble, yOffset, ySpeed: launchSpeed(yOffset) };
}

function slideRight(bubble: Bubble): Bubble {
  if (bubble.color === 0) return bubble;
  const xOffset = bubble.xOffset + 1;
  return { ...bubble, xOffset, xSpeed: launchSpeed(xOffset) };
}

/**
 * The column loop of compressBubbles(): from the right, a column whose bottom cell is empty is
 * empty. The columns left of it slide one step right and a new column arrives at x = 0. The same
 * x is then checked again (the x++ in the C++), since the column that slid into it may be empty.
 * A new column always has a bubble at the bottom, so this ends.
 */
export function closeEmptyColumns(grid: Grid, rng: Rng, animate: boolean, ids: IdCounter): Grid {
  const next = grid.slice();
  let changed = false;
  let x = GRID_SIZE - 1;
  while (x >= 0) {
    if (next[x][GRID_SIZE - 1].color !== 0) {
      x--;
      continue;
    }
    for (let x2 = x - 1; x2 >= 0; x2--) {
      next[x2 + 1] = animate ? next[x2].map(slideRight) : next[x2];
    }
    next[0] = newColumn(rng, animate, ids);
    changed = true;
  }
  return changed ? next : grid;
}

/**
 * A random column: height = floor(rng * GRID_SIZE) empty cells on top, random bubbles below.
 * Draws the height first, then colours from the bottom up, as the C++ called rand().
 */
function newColumn(rng: Rng, animate: boolean, ids: IdCounter): Bubble[] {
  const height = randomInt(rng, GRID_SIZE);
  const column = Array.from({ length: GRID_SIZE }, emptyBubble);
  for (let y = GRID_SIZE - 1; y >= height; y--) {
    const bubble = createBubble(randomColor(rng), ids);
    column[y] = animate ? { ...bubble, scaleStep: NUM_SCALE_STEPS - 1 } : bubble;
  }
  return column;
}
