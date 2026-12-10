/**
 * @fileoverview Plop rules engine (new in AlarmScallywag, not in EvilAlarm). Pure and immutable
 * like the Blubbels engine, whose board, bubbles, gravity and animation curve it shares:
 *
 * - A game starts with the bottom rows filled at random (no group of four anywhere) and a bag of
 *   random bubbles.
 * - A move drops the waiting bubble into a column; it lands on top of the stack there.
 * - Four or more touching bubbles of one colour pop and score n * n. Bubbles above fall, and a
 *   group that forms as they land pops too, scoring double, then triple (cascades).
 * - The game ends when the bag is empty or no column has room. Nothing ends it early otherwise.
 */
import { ANIMATION, GRID_SIZE } from '@/constants/blubbels';
import { PLOP_BAG_SIZE, PLOP_POP_SIZE, PLOP_START_ROWS } from '@/constants/plop';
import { applyGravity } from '@/core/blubbels/compress';
import { findCluster } from '@/core/blubbels/engine';
import { createBubble, emptyBubble, type IdCounter, launchSpeed } from '@/core/blubbels/grid';
import { randomColor, randomInt } from '@/core/blubbels/rng';
import type { Bubble, BubbleColor, Cell, Grid, PoppedBubble, Rng } from '@/types/blubbels.types';
import type {
  DropPreview,
  DropResult,
  PlopColor,
  PlopOptions,
  PlopState,
} from '@/types/plop.types';

const COLORS: readonly PlopColor[] = [1, 2, 3, 4, 5];
const NEIGHBOURS: readonly Cell[] = [
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];

function animateOption(options: PlopOptions | undefined): boolean {
  return options?.animate ?? true;
}

function cellKey({ x, y }: Cell): number {
  return y * GRID_SIZE + x;
}

function isInsideColumn(column: number): boolean {
  return Number.isInteger(column) && column >= 0 && column < GRID_SIZE;
}

/** Every group of PLOP_POP_SIZE or more touching bubbles of one colour. */
export function poppingGroups(grid: Grid): Cell[][] {
  const seen = new Set<number>();
  const groups: Cell[][] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (grid[x][y].color === 0 || seen.has(cellKey({ x, y }))) continue;
      const cluster = findCluster(grid, { x, y });
      for (const cell of cluster) seen.add(cellKey(cell));
      if (cluster.length >= PLOP_POP_SIZE) groups.push(cluster);
    }
  }
  return groups;
}

/** A colour none of the cell's neighbours has, so the cell joins no group. */
function loneColor(grid: Grid, cell: Cell, rng: Rng): BubbleColor {
  const taken = new Set(
    NEIGHBOURS.map((step) => ({ x: cell.x + step.x, y: cell.y + step.y }))
      .filter(({ x, y }) => x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE)
      .map(({ x, y }) => grid[x][y].color),
  );
  const free = COLORS.filter((color) => !taken.has(color));
  return free[randomInt(rng, free.length)] ?? COLORS[0];
}

/**
 * Recolours one bubble of each group of four or more until there are none, so nothing pops before
 * the first drop. A recoloured bubble matches none of its neighbours, so every pass shrinks a
 * group and the loop ends; the bound is only a safety net.
 */
function breakUpGroups(grid: Grid, rng: Rng): Grid {
  let current = grid;
  for (let pass = 0; pass < GRID_SIZE * GRID_SIZE; pass++) {
    const group = poppingGroups(current)[0];
    if (group === undefined) break;
    const cell = group[randomInt(rng, group.length)];
    const color = loneColor(current, cell, rng);
    current = replaceCell(current, cell, { ...current[cell.x][cell.y], color });
  }
  return current;
}

function replaceCell(grid: Grid, { x, y }: Cell, bubble: Bubble): Grid {
  const next = grid.slice();
  next[x] = grid[x].slice();
  next[x][y] = bubble;
  return next;
}

/** A new game: random bubbles in the bottom rows (dropping in from above) and a full bag. */
export function newPlopGame(rng: Rng, options?: PlopOptions): PlopState {
  const animate = animateOption(options);
  const ids: IdCounter = { next: 1 };
  const firstRow = GRID_SIZE - PLOP_START_ROWS;
  const filled: Grid = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, (_, y) =>
      y >= firstRow ? createBubble(randomColor(rng), ids) : emptyBubble(),
    ),
  );
  const resting = breakUpGroups(filled, rng);
  const grid = animate
    ? resting.map((column) =>
        column.map((bubble) =>
          bubble.color === 0
            ? bubble
            : { ...bubble, yOffset: GRID_SIZE, ySpeed: ANIMATION.INITIAL_SPEED },
        ),
      )
    : resting;
  const queue = Array.from({ length: PLOP_BAG_SIZE }, () => randomColor(rng));
  return { grid, score: 0, queue, nextId: ids.next, popped: [] };
}

/** The row a bubble dropped into `column` lands in, or -1 when the column is full (or not one). */
export function landingRow(grid: Grid, column: number): number {
  if (!isInsideColumn(column)) return -1;
  for (let y = GRID_SIZE - 1; y >= 0; y--) {
    if (grid[column][y].color === 0) return y;
  }
  return -1;
}

/** True while at least one column has room. */
export function hasRoom(grid: Grid): boolean {
  return grid.some((column) => column[0].color === 0);
}

/** The game is over when the bag is empty or the board is full. */
export function isPlopOver(state: PlopState): boolean {
  return state.queue.length === 0 || !hasRoom(state.grid);
}

/** The colour waiting to be dropped, or null once the bag is empty. */
export function waitingColor(state: PlopState): PlopColor | null {
  return state.queue[0] ?? null;
}

/** Columns whose top bubble has the waiting colour (where a drop grows a group). */
export function matchingColumns(state: PlopState): number[] {
  const color = waitingColor(state);
  if (color === null) return [];
  const columns: number[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    const top = landingRow(state.grid, x) + 1;
    if (top > 0 && top < GRID_SIZE && state.grid[x][top].color === color) columns.push(x);
  }
  return columns;
}

interface Resolution {
  grid: Grid;
  points: number;
  removed: number;
  /** How many rounds of pops happened (0 for none). */
  rounds: number;
  popped: PoppedBubble[];
}

function clearCells(grid: Grid, cells: readonly Cell[]): Grid {
  const next = grid.slice();
  for (const { x, y } of cells) {
    if (next[x] === grid[x]) next[x] = grid[x].slice();
    next[x][y] = emptyBubble();
  }
  return next;
}

/** Pops every group, lets the rest fall, and repeats until nothing pops. Round k scores k times. */
function resolve(grid: Grid, animate: boolean): Resolution {
  let current = grid;
  let points = 0;
  let removed = 0;
  let rounds = 0;
  const popped: PoppedBubble[] = [];
  for (let groups = poppingGroups(current); groups.length > 0; groups = poppingGroups(current)) {
    rounds++;
    const cells = groups.flat();
    points += groups.reduce((sum, group) => sum + group.length * group.length, 0) * rounds;
    removed += cells.length;
    for (const { x, y } of cells) {
      const { id, color } = current[x][y];
      popped.push({ id, color, x, y, progress: 0 });
    }
    current = applyGravity(clearCells(current, cells), animate);
  }
  return { grid: current, points, removed, rounds, popped };
}

/** The waiting bubble placed in `column`, or null when it cannot be dropped there. */
function place(
  state: PlopState,
  column: number,
  animate: boolean,
): { grid: Grid; cell: Cell; ids: IdCounter } | null {
  const color = waitingColor(state);
  const row = landingRow(state.grid, column);
  if (color === null || row < 0) return null;
  const ids: IdCounter = { next: state.nextId };
  const bubble = createBubble(color, ids);
  // It falls in from just above the board.
  const falling = animate ? { ...bubble, yOffset: row + 1, ySpeed: launchSpeed(row + 1) } : bubble;
  const cell = { x: column, y: row };
  return { grid: replaceCell(state.grid, cell, falling), cell, ids };
}

/** What dropping the waiting bubble into `column` would do, or null when it cannot go there. */
export function dropPreview(state: PlopState, column: number): DropPreview | null {
  const placed = place(state, column, false);
  if (placed === null) return null;
  const result = resolve(placed.grid, false);
  return {
    column,
    row: placed.cell.y,
    joined: findCluster(placed.grid, placed.cell),
    points: result.points,
    cascades: Math.max(0, result.rounds - 1),
  };
}

/**
 * Drops the waiting bubble into `column`: it lands, groups pop (cascades included) and the score
 * goes up. Null when the column is full or the bag is empty, which is not a move.
 */
export function dropAt(state: PlopState, column: number, options?: PlopOptions): DropResult | null {
  const animate = animateOption(options);
  const placed = place(state, column, animate);
  if (placed === null) return null;
  const result = resolve(placed.grid, animate);
  const next: PlopState = {
    grid: result.grid,
    score: state.score + result.points,
    queue: state.queue.slice(1),
    nextId: placed.ids.next,
    popped: animate ? [...state.popped, ...result.popped] : state.popped,
  };
  return {
    state: next,
    points: result.points,
    removed: result.removed,
    cascades: Math.max(0, result.rounds - 1),
    gameOver: isPlopOver(next),
  };
}
