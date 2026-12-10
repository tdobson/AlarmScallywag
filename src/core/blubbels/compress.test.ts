/**
 * @fileoverview Tests for the gravity half of compressBubbles(): the C++ loop, made safe and
 * with accumulated fall offsets, must behave like "every column drops to the bottom".
 * Column closing is covered through popAt in pop.test.ts.
 */
import { ANIMATION, GRID_SIZE } from '@/constants/blubbels';
import type { Grid, Rng } from '@/types/blubbels.types';
import { applyGravity } from './compress';
import { createRng } from './rng';
import { deepFreeze, gridFromRows, padRows, snapshot, toRows } from './test-utils';

const LETTERS = ['.', '.', 'G', 'B', 'R', 'O', 'Y'];

function randomRows(rng: Rng): string[] {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from(
      { length: GRID_SIZE },
      () => LETTERS[Math.floor(rng() * LETTERS.length)] ?? '.',
    ).join(''),
  );
}

/** What gravity should do to one column: the same bubbles, in order, packed at the bottom. */
function expectPackedColumn(before: Grid, after: Grid, x: number): void {
  const bubbles = before[x]
    .map((bubble, y) => ({ bubble, y }))
    .filter(({ bubble }) => bubble.color !== 0);
  const firstFilled = GRID_SIZE - bubbles.length;

  for (let y = 0; y < firstFilled; y++) {
    expect(after[x][y].color).toBe(0);
  }
  bubbles.forEach(({ bubble, y: oldY }, i) => {
    const newY = firstFilled + i;
    expect(after[x][newY].id).toBe(bubble.id);
    expect(after[x][newY].yOffset).toBe(newY - oldY);
    expect(after[x][newY].ySpeed).toBe(newY === oldY ? 0 : ANIMATION.INITIAL_SPEED);
  });
}

describe('applyGravity', () => {
  it('packs every column at the bottom with offsets equal to the distance fallen', () => {
    const rng = createRng(31);

    for (let round = 0; round < 40; round++) {
      // Arrange
      const grid = gridFromRows(randomRows(rng));

      // Act
      const after = applyGravity(grid, true);

      // Assert
      for (let x = 0; x < GRID_SIZE; x++) {
        expectPackedColumn(grid, after, x);
      }
    }
  });

  it('closes a gap of two and a gap of one in the same column', () => {
    // Arrange: column 0 from the top is G, gap of 2, B, gap of 1, R at the bottom
    const grid = gridFromRows([
      'G..........',
      '...........',
      '...........',
      'B..........',
      '...........',
      'R..........',
    ]);

    // Act
    const after = applyGravity(grid, true);

    // Assert
    expect(toRows(after)).toEqual(padRows(['G..........', 'B..........', 'R..........']));
    expect(after[0][8]).toMatchObject({ color: 1, yOffset: 3 });
    expect(after[0][9]).toMatchObject({ color: 2, yOffset: 1 });
    expect(after[0][10]).toMatchObject({ color: 3, yOffset: 0 });
  });

  it('ignores empty cells above the top bubble and leaves full columns alone', () => {
    const grid = gridFromRows(['GBRO.......', 'BROG.......', 'ROGGGGGGGGG']);

    const after = applyGravity(grid, true);

    expect(after).toEqual(grid);
    for (let x = 0; x < GRID_SIZE; x++) {
      expect(after[x]).toBe(grid[x]);
    }
  });

  it('moves bubbles without setting offsets when not animating', () => {
    const grid = gridFromRows(['G..........', '...........', 'B..........']);

    const after = applyGravity(grid, false);

    expect(toRows(after)).toEqual(padRows(['G..........', 'B..........']));
    expect(after[0][9]).toMatchObject({ yOffset: 0, ySpeed: 0 });
  });

  it('never mutates the grid it is given', () => {
    const grid = deepFreeze(
      gridFromRows(['G..........', '.B.........', 'R.G........', '..O........']),
    );
    const before = snapshot(grid);

    applyGravity(grid, true);

    expect(snapshot(grid)).toEqual(before);
  });
});
