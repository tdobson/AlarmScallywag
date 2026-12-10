/**
 * @fileoverview Test helpers for the Blubbels engine: build grids from readable strings, print
 * them back, scripted random numbers and deep freezing. Only imported by tests.
 *
 * Grid strings are rows from top to bottom, one character per column:
 * '.' empty, G green (1), B blue (2), R red (3), O orange (4), Y grey (5, since G is taken).
 * Digits 0..5 work too.
 */
import { GRID_SIZE, NUM_COLORS } from '@/constants/blubbels';
import type { BlubbelsState, Bubble, BubbleColor, Cell, Grid, Rng } from '@/types/blubbels.types';
import { advanceAnimations } from './engine';

const LETTERS: Record<string, BubbleColor> = {
  '.': 0,
  '0': 0,
  G: 1,
  '1': 1,
  B: 2,
  '2': 2,
  R: 3,
  '3': 3,
  O: 4,
  '4': 4,
  Y: 5,
  '5': 5,
};

const COLOR_LETTERS = ['.', 'G', 'B', 'R', 'O', 'Y'] as const;

function colorOf(letter: string): BubbleColor {
  const color = LETTERS[letter];
  if (color === undefined) {
    throw new Error(`Unknown bubble letter "${letter}"`);
  }
  return color;
}

/** Pads rows at the top with empty rows so there are GRID_SIZE of them (bubbles sit at the bottom). */
export function padRows(rows: string[]): string[] {
  if (rows.length > GRID_SIZE) {
    throw new Error(`Too many rows: ${rows.length}`);
  }
  for (const row of rows) {
    if (row.length !== GRID_SIZE) {
      throw new Error(`Row "${row}" must have ${GRID_SIZE} characters`);
    }
  }
  const blank = '.'.repeat(GRID_SIZE);
  return [...Array.from({ length: GRID_SIZE - rows.length }, () => blank), ...rows];
}

/**
 * A resting grid from rows (see padRows). Non-empty bubbles get ids 1, 2, 3... in the order
 * the original filled the grid (column by column, top to bottom). Empty cells get id 0.
 */
export function gridFromRows(rows: string[]): Grid {
  const padded = padRows(rows);
  let nextId = 1;
  return Array.from({ length: GRID_SIZE }, (_, x) =>
    Array.from({ length: GRID_SIZE }, (_unused, y) => {
      const color = colorOf(padded[y].charAt(x));
      const id = color === 0 ? 0 : nextId++;
      return restingBubble(color, id);
    }),
  );
}

/** A resting game state built from rows, with nextId following the last id used. */
export function stateFromRows(rows: string[], score = 0): BlubbelsState {
  const grid = gridFromRows(rows);
  return { grid, score, undo: null, nextId: maxId(grid) + 1, popped: [] };
}

/** The grid as GRID_SIZE strings, top row first (the inverse of gridFromRows). */
export function toRows(grid: Grid): string[] {
  return Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_unused, x) => COLOR_LETTERS[grid[x][y].color]).join(''),
  );
}

export function restingBubble(color: BubbleColor, id: number): Bubble {
  return { color, id, xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0, scaleStep: 0 };
}

export function maxId(grid: Grid): number {
  return Math.max(0, ...grid.flat().map((bubble) => bubble.id));
}

/** Where the bubble with this id is, or undefined. */
export function locate(grid: Grid, id: number): (Cell & { bubble: Bubble }) | undefined {
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (grid[x][y].id === id && grid[x][y].color !== 0) {
        return { x, y, bubble: grid[x][y] };
      }
    }
  }
  return undefined;
}

/** Every non-empty bubble with its cell. */
export function bubblesOf(grid: Grid): Array<Cell & { bubble: Bubble }> {
  return grid.flatMap((column, x) =>
    column.flatMap((bubble, y) => (bubble.color === 0 ? [] : [{ x, y, bubble }])),
  );
}

export interface ScriptedRng {
  rng: Rng;
  /** How many values have been drawn so far. */
  used: () => number;
}

/** An Rng that returns exactly these values in order and throws when it runs out. */
export function scriptedRng(values: number[]): ScriptedRng {
  let index = 0;
  const rng: Rng = () => {
    if (index >= values.length) {
      throw new Error(`Scripted rng exhausted after ${values.length} values`);
    }
    const value = values[index];
    index++;
    return value;
  };
  return { rng, used: () => index };
}

/** An Rng that must not be called. */
export function noRng(): Rng {
  return () => {
    throw new Error('Rng must not be used here');
  };
}

/** The rng value that makes floor(value * GRID_SIZE) equal `height`. */
export function heightDraw(height: number): number {
  return (height + 0.5) / GRID_SIZE;
}

/** The rng value that makes randomColor() return the colour of `letter`. */
export function colorDraw(letter: string): number {
  return (colorOf(letter) - 0.5) / NUM_COLORS;
}

/** Freezes an object graph so any mutation throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

/** Plain-data copy, for comparing before and after. */
export function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Sorts cells so lists can be compared regardless of order. */
export function sortCells(cells: Cell[]): Cell[] {
  return [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
}

/** A full grid with no two equal neighbours: no moves. */
export function checkerboardRows(): string[] {
  return Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_unused, x) => ((x + y) % 2 === 0 ? 'G' : 'B')).join(''),
  );
}

/** Runs every animation to the end in one big step. */
export function settle(state: BlubbelsState): BlubbelsState {
  return advanceAnimations(state, 60_000);
}
