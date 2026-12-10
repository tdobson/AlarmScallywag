/**
 * @fileoverview Tests for undoMove: restoring the grid and score, one level only, and the
 * reverse animation (id based, replacing the column heuristic in the C++ undo()).
 */
import { ANIMATION, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type { BlubbelsState } from '@/types/blubbels.types';
import { advanceAnimations, isAnimating, popAt, undoMove } from './engine';
import {
  bubblesOf,
  colorDraw,
  deepFreeze,
  heightDraw,
  locate,
  padRows,
  scriptedRng,
  settle,
  snapshot,
  stateFromRows,
  toRows,
} from './test-utils';

const SPEED = ANIMATION.INITIAL_SPEED;

// The same position as the hand-traced move in pop.test.ts. Ids: O(0,10)=1, B(1,9)=2,
// R(1,10)=3, greens 4, 5, 6 in column 2, column 3 is O=7, G=8, R=9, G=10, bottom row 11..17.
const ROWS = ['...O.......', '..GG.......', '.BGR.......', 'ORGGBOBOBOB'];

function afterMove(animate = true): { before: BlubbelsState; after: BlubbelsState } {
  const before = stateFromRows(ROWS, 3);
  const rng = scriptedRng([heightDraw(9), colorDraw('Y'), colorDraw('G')]).rng;
  const after = popAt(before, { x: 2, y: 9 }, rng, { animate }).state;
  return { before, after };
}

describe('undoMove: rules', () => {
  it('does nothing when there is no undo', () => {
    const state = stateFromRows(ROWS);

    expect(undoMove(state)).toBe(state);
  });

  it('restores the grid and the score and disables further undo', () => {
    // Arrange
    const { before, after } = afterMove();

    // Act
    const undone = undoMove(after);

    // Assert
    expect(toRows(undone.grid)).toEqual(padRows(ROWS));
    expect(undone.grid.map((column) => column.map((b) => b.id))).toEqual(
      before.grid.map((column) => column.map((b) => b.id)),
    );
    expect(undone.score).toBe(3);
    expect(undone.undo).toBeNull();
    expect(undoMove(undone)).toBe(undone);
  });

  it('removes the bubbles the move added and keeps handing out new ids', () => {
    const { after } = afterMove();

    const undone = undoMove(after);

    expect(locate(undone.grid, 18)).toBeUndefined();
    expect(locate(undone.grid, 19)).toBeUndefined();
    expect(undone.nextId).toBe(after.nextId);
  });

  it('never mutates the state it is given', () => {
    const { after } = afterMove();
    deepFreeze(after);
    const before = snapshot(after);

    undoMove(after);

    expect(snapshot(after)).toEqual(before);
  });
});

describe('undoMove: reverse animation', () => {
  it('moves each surviving bubble back from where it is now to where it was', () => {
    // Arrange: let the move finish animating first
    const { after } = afterMove();
    const settled = settle(after);

    // Act
    const { grid } = undoMove(settled);
    const at = (id: number) => locate(grid, id)?.bubble;

    // Assert: drawn x = x - xOffset, so a bubble now one column right gets xOffset -1
    expect(at(1)).toMatchObject({ xOffset: -1, xSpeed: -SPEED, yOffset: 0 });
    expect(at(2)).toMatchObject({ xOffset: -1, xSpeed: -SPEED, yOffset: 0 });
    expect(at(3)).toMatchObject({ xOffset: -1, xSpeed: -SPEED, yOffset: 0 });
    expect(at(7)).toMatchObject({ yOffset: -2, ySpeed: -SPEED, xOffset: 0 });
    expect(at(9)).toMatchObject({ yOffset: -1, ySpeed: -SPEED, xOffset: 0 });
    expect(at(11)).toMatchObject({ xOffset: 0, yOffset: 0, scaleStep: 0 });
  });

  it('grows the popped bubbles back in place', () => {
    const { after } = afterMove();

    const { grid } = undoMove(settle(after));

    for (const id of [4, 5, 6, 8, 10]) {
      expect(locate(grid, id)?.bubble).toMatchObject({
        scaleStep: NUM_SCALE_STEPS - 1,
        xOffset: 0,
        yOffset: 0,
      });
    }
  });

  it('starts every surviving bubble exactly where it is drawn, even mid-animation', () => {
    // Arrange: undo 100 ms into the move's animation
    const { after } = afterMove();
    const midway = advanceAnimations(after, 100);

    // Act
    const undone = undoMove(midway);

    // Assert
    for (const { x, y, bubble } of bubblesOf(undone.grid)) {
      const now = locate(midway.grid, bubble.id);
      if (now === undefined) continue;
      expect(x - bubble.xOffset).toBeCloseTo(now.x - now.bubble.xOffset, 12);
      expect(y - bubble.yOffset).toBeCloseTo(now.y - now.bubble.yOffset, 12);
    }
  });

  it('settles back onto the original grid', () => {
    const { before, after } = afterMove();

    const undone = settle(undoMove(settle(after)));

    expect(isAnimating(undone)).toBe(false);
    expect(undone.grid).toEqual(before.grid);
  });

  it('drops pop effects for bubbles that come back and keeps the others', () => {
    // Arrange
    const { after } = afterMove();
    const other = { id: 500, color: 2 as const, x: 0, y: 0, progress: 0.4 };
    const state = { ...after, popped: [...after.popped, other] };

    // Act
    const undone = undoMove(state);

    // Assert
    expect(undone.popped).toEqual([other]);
  });

  it('puts everything at rest when not animating', () => {
    const { before, after } = afterMove();

    const undone = undoMove(after, { animate: false });

    expect(undone.grid).toEqual(before.grid);
    expect(isAnimating({ ...undone, popped: [] })).toBe(false);
  });
});
