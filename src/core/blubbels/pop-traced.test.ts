/**
 * @fileoverview A Blubbels move traced by hand through the C++ (mouseReleaseEvent +
 * compressBubbles in legacy/maemo/src/modules/blubbels.cpp), checked cell by cell: gravity with
 * two gaps, an emptied column closed from the left, and a new column of rng-chosen height.
 */
import { ANIMATION, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type { BlubbelsState, PopResult } from '@/types/blubbels.types';
import { popAt } from './engine';
import {
  colorDraw,
  heightDraw,
  locate,
  padRows,
  scriptedRng,
  stateFromRows,
  toRows,
} from './test-utils';

const SPEED = ANIMATION.INITIAL_SPEED;
const GROWING = NUM_SCALE_STEPS - 1;

describe('popAt: a move traced by hand through the C++', () => {
  // x:  0123456789A
  // 7   ...O.......
  // 8   ..GG.......
  // 9   .BGR.......
  // 10  ORGGBOBOBOB
  // Ids are given column by column: O(0,10)=1, B(1,9)=2, R(1,10)=3, G=4,5,6 in column 2,
  // column 3 is O=7, G=8, R=9, G=10, then 11..17 along the bottom row.
  const rows = ['...O.......', '..GG.......', '.BGR.......', 'ORGGBOBOBOB'];

  function play(): { before: BlubbelsState; after: PopResult; used: number } {
    const before = stateFromRows(rows);
    const scripted = scriptedRng([heightDraw(9), colorDraw('Y'), colorDraw('G')]);
    const after = popAt(before, { x: 2, y: 9 }, scripted.rng);
    return { before, after, used: scripted.used() };
  }

  it('pops the five greens for 25 points and the game goes on', () => {
    const { after, used } = play();

    expect(after.removed).toBe(5);
    expect(after.points).toBe(25);
    expect(after.state.score).toBe(25);
    expect(after.gameOver).toBe(false);
    expect(used).toBe(3);
  });

  it('ends with the grid the C++ produces', () => {
    // Gravity: in column 3, O falls from 7 to 9 and R from 9 to 10. Column 2 is now empty,
    // so columns 0 and 1 slide right and a new column of height 9 (Y below G) appears at x = 0.
    expect(toRows(play().after.state.grid)).toEqual(padRows(['G.BO.......', 'YORRBOBOBOB']));
  });

  it('sets the offsets, speeds and scale steps the C++ sets (yOffset accumulated)', () => {
    const { grid } = play().after.state;
    const at = (id: number) => locate(grid, id);

    expect(at(1)).toMatchObject({ x: 1, y: 10, bubble: { xOffset: 1, xSpeed: SPEED, yOffset: 0 } });
    expect(at(2)).toMatchObject({ x: 2, y: 9, bubble: { xOffset: 1, xSpeed: SPEED } });
    expect(at(3)).toMatchObject({ x: 2, y: 10, bubble: { xOffset: 1, xSpeed: SPEED } });
    // The C++ gave the orange yoffset 1 (the last gap only); here it animates both rows.
    expect(at(7)).toMatchObject({ x: 3, y: 9, bubble: { yOffset: 2, ySpeed: SPEED, xOffset: 0 } });
    expect(at(9)).toMatchObject({ x: 3, y: 10, bubble: { yOffset: 1, ySpeed: SPEED } });
    expect(at(11)?.bubble).toMatchObject({ xOffset: 0, yOffset: 0 });
    expect(at(18)).toMatchObject({ x: 0, y: 10, bubble: { color: 5, scaleStep: GROWING } });
    expect(at(19)).toMatchObject({ x: 0, y: 9, bubble: { color: 1, scaleStep: GROWING } });
  });

  it('saves undo and pop effects for exactly the removed bubbles', () => {
    const { after } = play();
    const poppedIds = after.state.popped.map((p) => p.id).sort((a, b) => a - b);

    expect(poppedIds).toEqual([4, 5, 6, 8, 10]);
    expect(after.state.undo?.score).toBe(0);
    expect(toRows(after.state.undo?.grid ?? [])).toEqual(padRows(rows));
    expect(after.state.nextId).toBe(20);
  });
});
