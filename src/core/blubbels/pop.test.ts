/**
 * @fileoverview Tests for popAt: scoring, gravity, closing empty columns, game over, the undo
 * snapshot and pop effects. The hand-traced C++ move is in pop-traced.test.ts and whole-game
 * properties (immutability, unique ids, seeded replays) are in playthrough.test.ts.
 */
import { ANIMATION, GRID_SIZE, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type { BlubbelsState } from '@/types/blubbels.types';
import { popAt } from './engine';
import {
  colorDraw,
  heightDraw,
  locate,
  noRng,
  padRows,
  scriptedRng,
  stateFromRows,
  toRows,
} from './test-utils';

const SPEED = ANIMATION.INITIAL_SPEED;
const GROWING = NUM_SCALE_STEPS - 1;

describe('popAt: taps that do nothing', () => {
  const state = stateFromRows(['G..........', 'RBRBRBRBRBR']);

  it('ignores a single bubble', () => {
    const result = popAt(state, { x: 0, y: 9 }, noRng());

    expect(result).toEqual({ state, removed: 0, points: 0, gameOver: false });
    expect(result.state).toBe(state);
  });

  it('ignores an empty cell and a cell outside the grid', () => {
    expect(popAt(state, { x: 5, y: 2 }, noRng()).state).toBe(state);
    expect(popAt(state, { x: -1, y: 10 }, noRng()).state).toBe(state);
    expect(popAt(state, { x: 3, y: GRID_SIZE }, noRng()).removed).toBe(0);
  });
});

describe('popAt: scoring', () => {
  it('scores n * n for a cluster of n and adds it to the score', () => {
    // Arrange: three greens in a row on top of a row with no pairs, score already 10
    const state = stateFromRows(['GGG........', 'RBRBRBRBRBR'], 10);

    // Act
    const result = popAt(state, { x: 1, y: 9 }, noRng(), { animate: false });

    // Assert
    expect(result.removed).toBe(3);
    expect(result.points).toBe(9);
    expect(result.state.score).toBe(19);
  });

  it('scores 64 for a cluster of eight', () => {
    const state = stateFromRows([
      'BR.........',
      'GG.........',
      'RG.........',
      'GG.........',
      'OG.........',
      'GGBOBOBOBOO',
    ]);

    const result = popAt(state, { x: 1, y: 6 }, noRng());

    expect(result.removed).toBe(8);
    expect(result.points).toBe(64);
    expect(result.state.score).toBe(64);
  });
});

describe('popAt: gravity', () => {
  // Column 0 loses three bubbles in three separate gaps; column 1 loses everything below a red.
  const rows = [
    'BR.........',
    'GG.........',
    'RG.........',
    'GG.........',
    'OG.........',
    'GGBOBOBOBOO',
  ];

  it('lets bubbles fall to fill every gap, keeping their order', () => {
    const result = popAt(stateFromRows(rows), { x: 1, y: 6 }, noRng());

    expect(toRows(result.state.grid)).toEqual(
      padRows(['B..........', 'R..........', 'ORBOBOBOBOO']),
    );
  });

  it('animates each bubble over the full distance it fell (accumulated, not just the last gap)', () => {
    // Arrange
    const state = stateFromRows(rows);
    const blue = state.grid[0][5].id;
    const red = state.grid[0][7].id;
    const orange = state.grid[0][9].id;
    const redOnTop = state.grid[1][5].id;

    // Act
    const { grid } = popAt(state, { x: 1, y: 6 }, noRng()).state;

    // Assert: the C++ set yoffset = 1 for all three (the size of the last gap) and snapped
    expect(locate(grid, blue)).toMatchObject({ x: 0, y: 8, bubble: { yOffset: 3, ySpeed: SPEED } });
    expect(locate(grid, red)).toMatchObject({ x: 0, y: 9, bubble: { yOffset: 2, ySpeed: SPEED } });
    expect(locate(grid, orange)).toMatchObject({
      x: 0,
      y: 10,
      bubble: { yOffset: 1, ySpeed: SPEED },
    });
    expect(locate(grid, redOnTop)).toMatchObject({ x: 1, y: 10, bubble: { yOffset: 5 } });
  });

  it('leaves bubbles that did not move at rest and empty cells clean', () => {
    const { grid } = popAt(stateFromRows(rows), { x: 1, y: 6 }, noRng()).state;

    expect(grid[2][10]).toMatchObject({ color: 2, xOffset: 0, yOffset: 0, scaleStep: 0 });
    for (const cell of grid.flat().filter((b) => b.color === 0)) {
      expect(cell).toEqual({
        color: 0,
        id: 0,
        xOffset: 0,
        yOffset: 0,
        xSpeed: 0,
        ySpeed: 0,
        scaleStep: 0,
      });
    }
  });

  it('continues an offset that was still in flight instead of snapping', () => {
    // Arrange: the blue bubble is still drawn 0.25 cells above its cell from an earlier move
    const state = stateFromRows(rows);
    const blue = state.grid[0][5];
    state.grid[0][5] = { ...blue, yOffset: 0.25, ySpeed: 0.2 };

    // Act
    const { grid } = popAt(state, { x: 1, y: 6 }, noRng()).state;

    // Assert
    expect(locate(grid, blue.id)?.bubble).toMatchObject({ yOffset: 3.25, ySpeed: SPEED });
  });

  it('sets no offsets when not animating', () => {
    const { grid } = popAt(stateFromRows(rows), { x: 1, y: 6 }, noRng(), { animate: false }).state;

    for (const bubble of grid.flat()) {
      expect(bubble).toMatchObject({ xOffset: 0, yOffset: 0, scaleStep: 0 });
    }
  });
});

describe('popAt: closing an empty column', () => {
  it('slides the columns on its left to the right and drops a new column in at x = 0', () => {
    // Arrange: column 3 is a green pair and nothing else
    const state = stateFromRows(['...G.......', 'RBOGBOBOBOO']);
    const leftIds = [state.grid[0][10].id, state.grid[1][10].id, state.grid[2][10].id];
    const scripted = scriptedRng([heightDraw(8), colorDraw('G'), colorDraw('B'), colorDraw('R')]);

    // Act
    const { state: next } = popAt(state, { x: 3, y: 10 }, scripted.rng);

    // Assert: height 8 means rows 8..10 are filled, drawn bottom up (G, B, R)
    expect(scripted.used()).toBe(4);
    expect(toRows(next.grid)).toEqual(padRows(['R..........', 'B..........', 'GRBOBOBOBOO']));
    leftIds.forEach((id, i) => {
      expect(locate(next.grid, id)).toMatchObject({
        x: i + 1,
        y: 10,
        bubble: { xOffset: 1, xSpeed: SPEED, yOffset: 0 },
      });
    });
  });

  it('grows the new column in place with fresh ids', () => {
    const state = stateFromRows(['...G.......', 'RBOGBOBOBOO']);
    const rng = scriptedRng([heightDraw(8), colorDraw('G'), colorDraw('B'), colorDraw('R')]).rng;

    const { state: next } = popAt(state, { x: 3, y: 10 }, rng);

    const column = next.grid[0];
    expect(column.slice(0, 8).every((b) => b.color === 0)).toBe(true);
    expect(column.slice(8).map((b) => b.id)).toEqual([
      state.nextId + 2,
      state.nextId + 1,
      state.nextId,
    ]);
    for (const bubble of column.slice(8)) {
      expect(bubble).toMatchObject({ scaleStep: GROWING, xOffset: 0, yOffset: 0 });
    }
    expect(next.nextId).toBe(state.nextId + 3);
  });

  it('takes the height of the new column from the rng: 0 fills it, 10 leaves one bubble', () => {
    const state = stateFromRows(['...G.......', 'RBOGBOBOBOO']);
    const tall = scriptedRng([heightDraw(0), ...new Array<number>(11).fill(colorDraw('Y'))]);
    const short = scriptedRng([heightDraw(10), colorDraw('Y')]);

    const tallGrid = popAt(state, { x: 3, y: 10 }, tall.rng).state.grid;
    const shortGrid = popAt(state, { x: 3, y: 10 }, short.rng).state.grid;

    expect(tall.used()).toBe(12);
    expect(tallGrid[0].every((b) => b.color === 5)).toBe(true);
    expect(short.used()).toBe(2);
    expect(shortGrid[0].filter((b) => b.color !== 0)).toHaveLength(1);
    expect(shortGrid[0][10].color).toBe(5);
  });

  it('checks the same column again, so two empty columns get two new columns', () => {
    // Arrange: columns 3 and 4 are one green block
    const state = stateFromRows(['...GG......', 'RBOGGOBOBOO']);
    const red = state.grid[0][10].id;
    const scripted = scriptedRng([heightDraw(10), colorDraw('Y'), heightDraw(10), colorDraw('G')]);

    // Act
    const { state: next, points } = popAt(state, { x: 3, y: 9 }, scripted.rng);

    // Assert
    expect(points).toBe(16);
    expect(scripted.used()).toBe(4);
    expect(toRows(next.grid)).toEqual(padRows(['GYRBOOBOBOO']));
    expect(locate(next.grid, red)?.bubble).toMatchObject({ xOffset: 2, xSpeed: SPEED });
    expect(next.grid[1][10]).toMatchObject({ color: 5, xOffset: 1, scaleStep: GROWING });
    expect(next.grid[0][10]).toMatchObject({ color: 1, xOffset: 0, scaleStep: GROWING });
  });

  it('closes an empty column in the middle without touching the columns to its right', () => {
    // Arrange: column 5 is a green pair and nothing else
    const state = stateFromRows(['.....G.....', 'RORORGROROR']);
    const right = state.grid.slice(6).map((column) => column[10]);
    const leftRed = state.grid[0][10].id;
    const rng = scriptedRng([heightDraw(10), colorDraw('Y')]).rng;

    // Act
    const { state: next } = popAt(state, { x: 5, y: 9 }, rng);

    // Assert
    expect(toRows(next.grid)).toEqual(padRows(['YRORORROROR']));
    expect(next.grid.slice(6).map((column) => column[10])).toEqual(right);
    next.grid.slice(6).forEach((column, i) => {
      expect(column[10]).toBe(right[i]);
    });
    expect(locate(next.grid, leftRed)).toMatchObject({ x: 1, bubble: { xOffset: 1 } });
  });
});

describe('popAt: game over', () => {
  it('reports game over when no pair is left', () => {
    // Arrange: popping the green pair lets the red fall into a row with no pairs
    const state = stateFromRows(['R..........', 'G..........', 'GBOBOBOBOBO']);

    // Act
    const result = popAt(state, { x: 0, y: 10 }, noRng());

    // Assert
    expect(toRows(result.state.grid)).toEqual(padRows(['RBOBOBOBOBO']));
    expect(result.gameOver).toBe(true);
    expect(result.points).toBe(4);
  });

  it('carries on while a pair remains', () => {
    const state = stateFromRows(['R..........', 'G..........', 'GBOBOBOBOBB']);

    expect(popAt(state, { x: 0, y: 10 }, noRng()).gameOver).toBe(false);
  });
});

describe('popAt: undo snapshot and pop effects', () => {
  const rows = ['GGRB.......', 'RBOGBOBOBOO'];

  it('saves the grid before the move and the old score', () => {
    const state = stateFromRows(rows, 7);

    const { state: next } = popAt(state, { x: 0, y: 9 }, noRng(), { animate: false });

    expect(next.undo).not.toBeNull();
    expect(next.undo?.score).toBe(7);
    expect(next.undo?.grid).toEqual(state.grid);
  });

  it('marks the removed bubbles in the snapshot so undo grows them back', () => {
    const state = stateFromRows(rows);

    const { state: next } = popAt(state, { x: 0, y: 9 }, noRng());

    const saved = next.undo?.grid ?? [];
    expect(saved[0][9]).toEqual({ ...state.grid[0][9], scaleStep: GROWING });
    expect(saved[1][9]).toEqual({ ...state.grid[1][9], scaleStep: GROWING });
    expect(saved[2][9]).toEqual(state.grid[2][9]);
  });

  it('adds a pop effect for each removed bubble, after any still running', () => {
    // Arrange
    const state: BlubbelsState = {
      ...stateFromRows(rows),
      popped: [{ id: 99, color: 3, x: 4, y: 4, progress: 0.5 }],
    };

    // Act
    const { state: next } = popAt(state, { x: 1, y: 9 }, noRng());

    // Assert
    expect(next.popped).toHaveLength(3);
    expect(next.popped[0].id).toBe(99);
    expect(next.popped.slice(1)).toEqual(
      expect.arrayContaining([
        { id: state.grid[0][9].id, color: 1, x: 0, y: 9, progress: 0 },
        { id: state.grid[1][9].id, color: 1, x: 1, y: 9, progress: 0 },
      ]),
    );
  });

  it('adds no pop effects when not animating', () => {
    const { state: next } = popAt(stateFromRows(rows), { x: 1, y: 9 }, noRng(), { animate: false });

    expect(next.popped).toEqual([]);
  });
});
