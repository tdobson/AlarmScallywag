/**
 * @fileoverview Boards for the Blubbels UI tests (and the dev preview), built through the engine
 * API: newGame() with a scripted random source picks every colour. Not used by the app itself.
 */
import { GRID_SIZE, NUM_COLORS } from '@/constants/blubbels';
import { newGame } from '@/core/blubbels/engine';
import type { BlubbelsState, Cell, Grid, Rng } from '@/types/blubbels.types';

/** The one move left on nearlyFinishedGame(): a red pair in the top right corner. */
export const LAST_PAIR: Cell = { x: GRID_SIZE - 2, y: 0 };

/** Every cell, column by column (the order newGame() fills the grid in). */
export function allCells(): Cell[] {
  return Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => ({
    x: Math.floor(i / GRID_SIZE),
    y: i % GRID_SIZE,
  }));
}

/** An Rng that makes newGame() draw these colours (1..5), column by column, top to bottom. */
function colorScript(colors: readonly number[]): Rng {
  let index = 0;
  return () => {
    const color = colors[index % colors.length];
    index++;
    return (color - 0.5) / NUM_COLORS;
  };
}

/**
 * A full board with exactly one move left: a green and blue checkerboard, which has no pairs,
 * with a red pair at LAST_PAIR. Popping it scores 4 and ends the game without new bubbles.
 */
export function nearlyFinishedGame(options?: { animate?: boolean }): BlubbelsState {
  const colors = allCells().map(({ x, y }) => {
    if (y === LAST_PAIR.y && x >= LAST_PAIR.x) return 3;
    return (x + y) % 2 === 0 ? 1 : 2;
  });
  return newGame(colorScript(colors), { animate: options?.animate ?? false });
}

/** The cell's colour, for readable assertions. */
export function colorAt(grid: Grid, cell: Cell): number {
  return grid[cell.x][cell.y].color;
}
