/**
 * @fileoverview Tests for the Plop engine: a new game, where a drop lands, pops and cascades,
 * the preview, the end of a game, the animation hooks, and the balance against the alarm target.
 */
import { GRID_SIZE } from '@/constants/blubbels';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { PLOP_BAG_SIZE, PLOP_START_ROWS } from '@/constants/plop';
import { advanceAnimations, isAnimating } from '@/core/blubbels/engine';
import { createRng } from '@/core/blubbels/rng';
import { deepFreeze, gridFromRows, sortCells, toRows } from '@/core/blubbels/test-utils';
import type { Rng } from '@/types/blubbels.types';
import type { PlopState } from '@/types/plop.types';
import {
  dropAt,
  dropPreview,
  hasRoom,
  isPlopOver,
  landingRow,
  matchingColumns,
  newPlopGame,
  poppingGroups,
  waitingColor,
} from './engine';
import { plopFromRows } from './test-utils';

const STILL = { animate: false } as const;

describe('newPlopGame', () => {
  it('fills the bottom rows, leaves the rest empty and has no group that would pop', () => {
    // Act
    const state = newPlopGame(createRng(7), STILL);

    // Assert
    const rows = toRows(state.grid);
    const firstFilled = GRID_SIZE - PLOP_START_ROWS;
    rows.forEach((row, y) => {
      if (y < firstFilled) expect(row).toBe('.'.repeat(GRID_SIZE));
      else expect(row).not.toContain('.');
    });
    expect(poppingGroups(state.grid)).toEqual([]);
  });

  it('starts with a full bag of real colours and no score', () => {
    const state = newPlopGame(createRng(7), STILL);

    expect(state.queue).toHaveLength(PLOP_BAG_SIZE);
    for (const color of state.queue) {
      expect(color).toBeGreaterThanOrEqual(1);
      expect(color).toBeLessThanOrEqual(5);
    }
    expect(state.score).toBe(0);
    expect(state.popped).toEqual([]);
  });

  it('is the same game for the same seed', () => {
    expect(newPlopGame(createRng(42), STILL)).toEqual(newPlopGame(createRng(42), STILL));
  });

  it('never starts with a group of four, whatever the seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect(poppingGroups(newPlopGame(createRng(seed), STILL).grid)).toEqual([]);
    }
  });

  it('drops the starting bubbles in from above when animating', () => {
    const state = newPlopGame(createRng(3));

    const bubbles = state.grid.flat().filter((bubble) => bubble.color !== 0);
    expect(bubbles.every((bubble) => bubble.yOffset === GRID_SIZE)).toBe(true);
    expect(isAnimating(state)).toBe(true);
    expect(isAnimating(advanceAnimations(state, 60_000))).toBe(false);
  });
});

describe('landingRow and hasRoom', () => {
  it('lands on top of the stack, or reports a full column', () => {
    // Arrange: column 0 has 5 bubbles, column 1 is empty, column 2 is full.
    const rows = Array.from({ length: GRID_SIZE }, (_, y) => {
      const c0 = y >= GRID_SIZE - 5 ? (y % 2 ? 'G' : 'B') : '.';
      const c2 = y % 2 ? 'R' : 'O';
      return `${c0}.${c2}........`;
    });
    const grid = gridFromRows(rows);

    // Act and Assert
    expect(landingRow(grid, 0)).toBe(GRID_SIZE - 6);
    expect(landingRow(grid, 1)).toBe(GRID_SIZE - 1);
    expect(landingRow(grid, 2)).toBe(-1);
    expect(landingRow(grid, -1)).toBe(-1);
    expect(landingRow(grid, GRID_SIZE)).toBe(-1);
    expect(landingRow(grid, 1.5)).toBe(-1);
    expect(hasRoom(grid)).toBe(true);
  });
});

describe('dropAt', () => {
  it('puts the waiting bubble on top of the column and uses it up', () => {
    // Arrange
    const state = plopFromRows(['B..........'], 'GR');

    // Act
    const result = dropAt(state, 0, STILL);

    // Assert
    expect(result).not.toBeNull();
    expect(toRows(result?.state.grid ?? [])).toEqual(
      toRows(gridFromRows(['G..........', 'B..........'])),
    );
    expect(result?.state.queue).toEqual([3]);
    expect(result?.points).toBe(0);
    expect(result?.state.score).toBe(0);
    expect(waitingColor(result?.state ?? state)).toBe(3);
  });

  it('pops four in a row for 16 points', () => {
    const state = plopFromRows(['GGGB.......'], 'G');

    const result = dropAt(state, 4, STILL);

    expect(result?.state.grid[4][GRID_SIZE - 1].color).toBe(1);
    // Column 4 is next to B, not G: nothing pops there.
    expect(result?.points).toBe(0);

    const popping = dropAt(plopFromRows(['GGG.B......'], 'G'), 3, STILL);
    expect(popping?.points).toBe(16);
    expect(popping?.removed).toBe(4);
    expect(toRows(popping?.state.grid ?? [])).toEqual(toRows(gridFromRows(['....B......'])));
  });

  it('scores n * n for the whole joined group, so joining two threes beats a four', () => {
    const result = dropAt(plopFromRows(['GGG.GGG....'], 'G'), 3, STILL);

    expect(result?.removed).toBe(7);
    expect(result?.points).toBe(49);
  });

  it('lets bubbles above fall, and a group they form pops again for double points', () => {
    // Arrange: the drop completes GGGG on the bottom row; the R above column 3 then falls next
    // to RRR and makes a second group of four.
    const state = plopFromRows(['...R.......', '.GGGRRR....'], 'G');

    // Act
    const result = dropAt(state, 0, STILL);

    // Assert: 16 for the greens, then 16 x 2 for the reds.
    expect(result?.cascades).toBe(1);
    expect(result?.removed).toBe(8);
    expect(result?.points).toBe(16 + 32);
    expect(toRows(result?.state.grid ?? []).every((row) => row === '.'.repeat(GRID_SIZE))).toBe(
      true,
    );
  });

  it('is not a move on a full column or with an empty bag', () => {
    const full = Array.from({ length: GRID_SIZE }, (_, y) => (y % 2 ? 'G' : 'B') + '.'.repeat(10));

    expect(dropAt(plopFromRows(full, 'R'), 0, STILL)).toBeNull();
    expect(dropAt(plopFromRows(['B..........'], ''), 1, STILL)).toBeNull();
  });

  it('ends the game when the last bubble is dropped', () => {
    const result = dropAt(plopFromRows(['B..........'], 'R'), 1, STILL);

    expect(result?.gameOver).toBe(true);
    expect(isPlopOver(result?.state ?? plopFromRows([], 'R'))).toBe(true);
  });

  it('ends the game when the board fills up, even with bubbles left in the bag', () => {
    // Arrange: a full board but one cell, no groups anywhere, and a drop that pops nothing.
    const rows = Array.from({ length: GRID_SIZE }, (_, y) =>
      Array.from({ length: GRID_SIZE }, (_unused, x) => ((x + y) % 2 ? 'G' : 'B')).join(''),
    );
    rows[0] = `.${rows[0].slice(1)}`;
    const state = plopFromRows(rows, 'RRR');

    // Act
    const result = dropAt(state, 0, STILL);

    // Assert
    expect(result?.gameOver).toBe(true);
    expect(hasRoom(result?.state.grid ?? [])).toBe(false);
    expect(result?.state.queue).toHaveLength(2);
  });

  it('never changes the state it is given', () => {
    const state = deepFreeze(plopFromRows(['...R.......', '.GGGRRR....'], 'GB'));

    expect(() => dropAt(state, 0)).not.toThrow();
  });

  it('animates: the new bubble falls in from above the board, and pops leave effects', () => {
    const quiet = dropAt(plopFromRows(['B..........'], 'R'), 1);
    const bubble = quiet?.state.grid[1][GRID_SIZE - 1];
    expect(bubble?.yOffset).toBe(GRID_SIZE);
    expect(bubble?.ySpeed).toBeGreaterThan(0);

    const popping = dropAt(plopFromRows(['GGG........'], 'G'), 3);
    expect(popping?.state.popped).toHaveLength(4);
    expect(dropAt(plopFromRows(['GGG........'], 'G'), 3, STILL)?.state.popped).toEqual([]);
  });
});

describe('dropPreview', () => {
  it('shows where the bubble lands, the group it joins and the points, without moving anything', () => {
    // Arrange
    const state = deepFreeze(plopFromRows(['...R.......', '.GGGRRR....'], 'G'));

    // Act
    const preview = dropPreview(state, 0);

    // Assert
    expect(preview?.row).toBe(GRID_SIZE - 1);
    expect(sortCells(preview?.joined ?? [])).toEqual(
      sortCells([0, 1, 2, 3].map((x) => ({ x, y: GRID_SIZE - 1 }))),
    );
    expect(preview?.points).toBe(dropAt(state, 0, STILL)?.points);
    expect(preview?.cascades).toBe(1);
  });

  it('joins nothing on another colour, and is null where a drop is not a move', () => {
    const state = plopFromRows(['B..........'], 'R');

    expect(dropPreview(state, 0)?.joined).toEqual([{ x: 0, y: GRID_SIZE - 2 }]);
    expect(dropPreview(state, 0)?.points).toBe(0);
    expect(dropPreview(plopFromRows(['B..........'], ''), 0)).toBeNull();
  });
});

describe('matchingColumns', () => {
  it('lists the columns whose top bubble has the waiting colour', () => {
    const state = plopFromRows(['G..R.......', 'BG.GG......'], 'G');

    expect(matchingColumns(state)).toEqual([0, 1, 4]);
  });
});

/** Drops every bubble on its own colour: pop if possible, else join the biggest group, else go low. */
function carefulColumn(state: PlopState): number {
  let best = -1;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (let column = 0; column < GRID_SIZE; column++) {
    const preview = dropPreview(state, column);
    if (preview === null) continue;
    const size = preview.joined.length;
    const value =
      preview.points > 0
        ? 1000 + preview.points
        : size > 1
          ? size * 10 + preview.row
          : preview.row - 20;
    if (value > bestValue) {
      bestValue = value;
      best = column;
    }
  }
  return best;
}

function randomColumn(state: PlopState, rng: Rng): number {
  const open = Array.from({ length: GRID_SIZE }, (_, x) => x).filter(
    (x) => landingRow(state.grid, x) >= 0,
  );
  return open[Math.floor(rng() * open.length)];
}

function playOut(seed: number, choose: (state: PlopState) => number): number {
  let state = newPlopGame(createRng(seed), STILL);
  while (!isPlopOver(state)) {
    const result = dropAt(state, choose(state), STILL);
    if (result === null) break;
    state = result.state;
  }
  return state.score;
}

describe('balance against the default alarm target', () => {
  const target = DEFAULT_SETTINGS.blubbelsThreshold;
  const seeds = Array.from({ length: 12 }, (_, i) => 1000 + i);

  it('lets careful play (each bubble on its own colour) reach the target in most games', () => {
    const passed = seeds.filter((seed) => playOut(seed, carefulColumn) >= target);

    expect(passed.length).toBeGreaterThanOrEqual(10);
  });

  it('keeps random drops well short of it (a lucky game is possible, about 1 in 100)', () => {
    const rng = createRng(99);
    const scores = seeds.map((seed) => playOut(seed, (s) => randomColumn(s, rng)));

    const sorted = [...scores].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeLessThan(target / 2);
    expect(scores.filter((score) => score >= target).length).toBeLessThanOrEqual(1);
  });
});
