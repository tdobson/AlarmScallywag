/**
 * @fileoverview Board geometry against resizeEvent, getGridPos and paintEvent in blubbels.cpp.
 */
import { GRID_SIZE } from '@/constants/blubbels';
import type { EdgeSegment } from '@/core/blubbels/engine';
import { selectionOutline } from '@/core/blubbels/engine';
import {
  badgeContains,
  boardGeometry,
  bubbleCenter,
  cellAtPoint,
  dotPattern,
  edgeToPixel,
  mergeEdges,
  outlineBounds,
  outlinePath,
  pointsBadge,
  selectionBadge,
} from './board-geometry';
import {
  allCells,
  L_OUTSIDE,
  L_SHAPE,
  LAST_PAIR,
  lShapedGame,
  nearlyFinishedGame,
} from './test-boards';

describe('boardGeometry', () => {
  it('matches resizeEvent for the N900 board size', () => {
    // 400 px: margin 400 / 70 = 5, bubble (400 - 5 * 12) / 11 = 30, xoff (400 - 60 - 330) / 2 = 5
    expect(boardGeometry(400)).toEqual({
      size: 400,
      margin: 5,
      bubble: 30,
      pitch: 35,
      offset: 5,
      textScale: 1,
    });
  });

  it('floors fractional layout sizes like the integer maths did', () => {
    const geometry = boardGeometry(411.43);
    expect(geometry.size).toBe(411);
    expect(geometry.margin).toBe(5);
    expect(geometry.bubble).toBe(31);
    expect(geometry.offset).toBe(Math.floor((411 - 60 - 341) / 2));
  });

  it('is empty for no space', () => {
    expect(boardGeometry(0).bubble).toBe(0);
    expect(cellAtPoint(boardGeometry(0), 0, 0)).toBeNull();
  });
});

describe('cellAtPoint (getGridPos)', () => {
  const geometry = boardGeometry(400);

  it('finds every cell from the centre of its bubble', () => {
    for (const cell of allCells()) {
      const center = bubbleCenter(geometry, cell.x, cell.y);
      expect(cellAtPoint(geometry, center.x, center.y)).toEqual(cell);
    }
  });

  it('truncates towards zero, so the first half margin still belongs to cell 0', () => {
    // x - xoff = 0, (0 - margin / 2) / pitch truncates to 0 in C++
    expect(cellAtPoint(geometry, 5, 5)).toEqual({ x: 0, y: 0 });
  });

  it('returns null left of or above the grid and past its far edge', () => {
    expect(cellAtPoint(geometry, 4, 50)).toBeNull();
    expect(cellAtPoint(geometry, 50, 4)).toBeNull();
    expect(cellAtPoint(geometry, 391, 391)).toEqual({ x: 10, y: 10 });
    expect(cellAtPoint(geometry, 395, 50)).toBeNull();
    expect(cellAtPoint(geometry, Number.NaN, 50)).toBeNull();
  });

  it('treats an empty cell as no cell when given the grid', () => {
    const state = nearlyFinishedGame();
    const grid = state.grid.map((column) => column.slice());
    grid[3][4] = { ...grid[3][4], color: 0, id: 0 };
    const center = bubbleCenter(geometry, 3, 4);

    expect(cellAtPoint(geometry, center.x, center.y, grid)).toBeNull();
    expect(cellAtPoint(geometry, center.x, center.y)).toEqual({ x: 3, y: 4 });
  });
});

describe('bubbleCenter', () => {
  it('places a bubble a margin in from its cell and moves it back by its offsets', () => {
    const geometry = boardGeometry(400);
    expect(bubbleCenter(geometry, 0, 0)).toEqual({ x: 5 + 5 + 15, y: 5 + 5 + 15 });
    expect(bubbleCenter(geometry, 2, 3, 1, 0.5)).toEqual({ x: 25 + 35, y: 25 + 2.5 * 35 });
  });
});

describe('selection outline', () => {
  const geometry = boardGeometry(400);
  const horizontal = (y: number, x1: number, x2: number): EdgeSegment => ({ x1, y1: y, x2, y2: y });
  const vertical = (x: number, y1: number, y2: number): EdgeSegment => ({ x1: x, y1, x2: x, y2 });

  it('joins touching edges on the same line and keeps the rest', () => {
    const edges = [
      horizontal(0, 1, 2),
      horizontal(0, 0, 1),
      horizontal(0, 3, 4),
      vertical(2, 0, 1),
    ];

    expect(mergeEdges(edges)).toEqual([
      horizontal(0, 0, 2),
      horizontal(0, 3, 4),
      vertical(2, 0, 1),
    ]);
  });

  it('draws a pair as four lines halfway through the margins', () => {
    const { grid } = nearlyFinishedGame();
    const pair = [LAST_PAIR, { x: LAST_PAIR.x + 1, y: 0 }];
    const edges = selectionOutline(grid, pair);

    const path = outlinePath(geometry, edges);

    expect(path.match(/M/g)).toHaveLength(4);
    const left = edgeToPixel(geometry, LAST_PAIR.x);
    const right = edgeToPixel(geometry, GRID_SIZE);
    const top = edgeToPixel(geometry, 0);
    const bottom = edgeToPixel(geometry, 1);
    expect(top).toBe(7.5);
    expect(path).toContain(`M${left} ${top}L${right} ${top}`);
    expect(path).toContain(`M${left} ${bottom}L${right} ${bottom}`);
    expect(outlineBounds(geometry, edges)).toEqual({
      minX: left,
      minY: top,
      maxX: right,
      maxY: bottom,
    });
  });

  it('has no bounds without edges', () => {
    expect(outlineBounds(geometry, [])).toBeNull();
  });

  it('fits a whole number of dots on every cell edge', () => {
    for (const side of [300, 400, 412, 800]) {
      const g = boardGeometry(side);
      const [dash, gap] = dotPattern(g).dashArray.split(' ').map(Number);
      const dots = g.pitch / (dash + gap);
      expect(Math.abs(dots - Math.round(dots))).toBeLessThan(0.05);
      expect(dotPattern(g).width).toBeCloseTo(Math.max(1, g.margin / 3));
    }
  });

  it('centres the points badge on the outline, sized like the original', () => {
    const badge = pointsBadge(geometry, { minX: 10, minY: 20, maxX: 80, maxY: 40 }, '16');
    expect(badge.width).toBe(36);
    expect(badge.height).toBe(26);
    expect(badge.x + badge.width / 2).toBe(45);
    expect(badge.y + badge.height / 2).toBe(30);
    expect(badge.fontSize).toBe(20);
  });

  it('finds the badge of a selection and tells which points it covers', () => {
    const grid = lShapedGame().grid;
    const badge = selectionBadge(geometry, grid, L_SHAPE);
    if (badge === null) throw new Error('no badge');
    const middle = { x: badge.x + badge.width / 2, y: badge.y + badge.height / 2 };

    // The badge sits over a green bubble that is not in the red L.
    expect(cellAtPoint(geometry, middle.x, middle.y, grid)).toEqual(L_OUTSIDE);
    expect(badgeContains(badge, middle.x, middle.y)).toBe(true);
    expect(badgeContains(badge, badge.x - 1, middle.y)).toBe(false);
    expect(badgeContains(badge, middle.x, badge.y + badge.height + 1)).toBe(false);
    expect(selectionBadge(geometry, grid, [])).toBeNull();
  });
});
