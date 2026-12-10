/**
 * @fileoverview Tests for starting a game, finding clusters, checking for moves, the selection
 * outline and the bubble scale curve. Popping, undo and animation have their own test files.
 */
import { ANIMATION, GRID_SIZE, NUM_COLORS } from '@/constants/blubbels';
import type { EdgeSegment } from './engine';
import {
  bubbleScale,
  findCluster,
  hasMoves,
  newGame,
  selectionAt,
  selectionOutline,
} from './engine';
import { createRng } from './rng';
import { checkerboardRows, gridFromRows, scriptedRng, sortCells } from './test-utils';

describe('newGame', () => {
  it('fills all 121 cells with coloured bubbles and unique ids starting at 1', () => {
    // Act
    const state = newGame(createRng(1));

    // Assert
    const bubbles = state.grid.flat();
    expect(state.grid).toHaveLength(GRID_SIZE);
    for (const column of state.grid) {
      expect(column).toHaveLength(GRID_SIZE);
    }
    expect(bubbles).toHaveLength(121);
    for (const bubble of bubbles) {
      expect(bubble.color).toBeGreaterThanOrEqual(1);
      expect(bubble.color).toBeLessThanOrEqual(NUM_COLORS);
    }
    const ids = bubbles.map((b) => b.id).sort((a, b) => a - b);
    expect(ids).toEqual(Array.from({ length: 121 }, (_, i) => i + 1));
    expect(state.nextId).toBe(122);
  });

  it('starts with score 0, no undo and no pop effects', () => {
    const state = newGame(createRng(1));

    expect(state.score).toBe(0);
    expect(state.undo).toBeNull();
    expect(state.popped).toEqual([]);
  });

  it('fills column by column, top to bottom, one rng draw per bubble (as restart() did)', () => {
    // Arrange: colours cycle G, B, R, O, Y
    const draws = Array.from({ length: 121 }, (_, i) => ((i % NUM_COLORS) + 0.5) / NUM_COLORS);
    const { rng, used } = scriptedRng(draws);

    // Act
    const state = newGame(rng, { animate: false });

    // Assert
    expect(used()).toBe(121);
    expect(state.grid[0][0].color).toBe(1);
    expect(state.grid[0][1].color).toBe(2);
    expect(state.grid[0][4].color).toBe(5);
    expect(state.grid[1][0].color).toBe((GRID_SIZE % NUM_COLORS) + 1);
    expect(state.grid[0][0].id).toBe(1);
    expect(state.grid[0][1].id).toBe(2);
    expect(state.grid[1][0].id).toBe(12);
  });

  it('slides every bubble in from the left when animating', () => {
    const state = newGame(createRng(3));

    for (const bubble of state.grid.flat()) {
      expect(bubble.xOffset).toBe(GRID_SIZE + 0.5);
      expect(bubble.xSpeed).toBe(ANIMATION.INITIAL_SPEED);
      expect(bubble.yOffset).toBe(0);
      expect(bubble.ySpeed).toBe(0);
      expect(bubble.scaleStep).toBe(0);
    }
  });

  it('puts every bubble at rest when not animating', () => {
    const state = newGame(createRng(3), { animate: false });

    for (const bubble of state.grid.flat()) {
      expect(bubble).toMatchObject({ xOffset: 0, yOffset: 0, xSpeed: 0, ySpeed: 0, scaleStep: 0 });
    }
  });

  it('is reproducible from a seed', () => {
    expect(newGame(createRng(2026))).toEqual(newGame(createRng(2026)));
    expect(newGame(createRng(2026)).grid).not.toEqual(newGame(createRng(2027)).grid);
  });
});

describe('findCluster', () => {
  const grid = gridFromRows(['GGB.YY.....', '.GB.Y......', 'RRRBYG.....', 'G.R.G......']);
  // Rows are padded at the top, so the first row above is y = 7.

  it('finds every same-colour bubble connected left, right, up or down', () => {
    // Act
    const cluster = findCluster(grid, { x: 1, y: 7 });

    // Assert
    expect(sortCells(cluster)).toEqual([
      { x: 0, y: 7 },
      { x: 1, y: 7 },
      { x: 1, y: 8 },
    ]);
  });

  it('puts the tapped cell first', () => {
    expect(findCluster(grid, { x: 1, y: 8 })[0]).toEqual({ x: 1, y: 8 });
  });

  it('follows bends and returns each cell once', () => {
    const cluster = findCluster(grid, { x: 0, y: 9 });

    expect(sortCells(cluster)).toEqual([
      { x: 0, y: 9 },
      { x: 1, y: 9 },
      { x: 2, y: 9 },
      { x: 2, y: 10 },
    ]);
  });

  it('does not connect diagonally', () => {
    expect(findCluster(grid, { x: 5, y: 9 })).toEqual([{ x: 5, y: 9 }]);
    expect(findCluster(grid, { x: 4, y: 10 })).toEqual([{ x: 4, y: 10 }]);
  });

  it('returns a single bubble on its own', () => {
    expect(findCluster(grid, { x: 3, y: 9 })).toEqual([{ x: 3, y: 9 }]);
  });

  it('returns [] for an empty cell or a cell outside the grid', () => {
    expect(findCluster(grid, { x: 0, y: 0 })).toEqual([]);
    expect(findCluster(grid, { x: 3, y: 7 })).toEqual([]);
    expect(findCluster(grid, { x: -1, y: 7 })).toEqual([]);
    expect(findCluster(grid, { x: GRID_SIZE, y: 7 })).toEqual([]);
    expect(findCluster(grid, { x: 1.5, y: 7 })).toEqual([]);
  });

  it('handles a whole grid of one colour without recursion trouble', () => {
    const full = gridFromRows(Array.from({ length: GRID_SIZE }, () => 'R'.repeat(GRID_SIZE)));

    const cluster = findCluster(full, { x: 5, y: 5 });

    expect(cluster).toHaveLength(121);
    expect(new Set(cluster.map((c) => `${c.x},${c.y}`)).size).toBe(121);
  });
});

describe('selectionAt', () => {
  const grid = gridFromRows(['GGB........', 'RBR........']);

  it('selects a cluster of two or more', () => {
    expect(sortCells(selectionAt(grid, { x: 0, y: 9 }))).toEqual([
      { x: 0, y: 9 },
      { x: 1, y: 9 },
    ]);
  });

  it('does not select a single bubble or an empty cell', () => {
    expect(selectionAt(grid, { x: 2, y: 9 })).toEqual([]);
    expect(selectionAt(grid, { x: 0, y: 10 })).toEqual([]);
    expect(selectionAt(grid, { x: 5, y: 5 })).toEqual([]);
  });
});

describe('hasMoves', () => {
  it('is false for a checkerboard', () => {
    expect(hasMoves(gridFromRows(checkerboardRows()))).toBe(false);
  });

  it('finds a horizontal pair, even on the right edge', () => {
    const rows = checkerboardRows();
    rows[3] = `${rows[3].slice(0, GRID_SIZE - 1)}${rows[3].charAt(GRID_SIZE - 2)}`;

    expect(hasMoves(gridFromRows(rows))).toBe(true);
  });

  it('finds a vertical pair, even on the bottom row', () => {
    const rows = checkerboardRows();
    rows[GRID_SIZE - 1] = rows[GRID_SIZE - 2];

    expect(hasMoves(gridFromRows(rows))).toBe(true);
  });

  it('never counts two empty cells as a move', () => {
    expect(hasMoves(gridFromRows(['GBGBGBGBGBG']))).toBe(false);
    expect(hasMoves(gridFromRows([]))).toBe(false);
  });
});

describe('selectionOutline', () => {
  const sortSegments = (segments: EdgeSegment[]): EdgeSegment[] =>
    [...segments].sort((a, b) => a.x1 - b.x1 || a.y1 - b.y1 || a.x2 - b.x2 || a.y2 - b.y2);

  it('draws the outside edges of a pair in the bottom left corner', () => {
    // Arrange
    const grid = gridFromRows(['GGB........']);
    const selection = selectionAt(grid, { x: 0, y: 10 });

    // Act
    const outline = selectionOutline(grid, selection);

    // Assert: left and bottom edges are the grid border, top edges face empty cells,
    // the right edge faces a blue bubble, and the shared edge is not drawn.
    expect(sortSegments(outline)).toEqual(
      sortSegments([
        { x1: 0, y1: 10, x2: 0, y2: 11 },
        { x1: 0, y1: 10, x2: 1, y2: 10 },
        { x1: 0, y1: 11, x2: 1, y2: 11 },
        { x1: 1, y1: 10, x2: 2, y2: 10 },
        { x1: 1, y1: 11, x2: 2, y2: 11 },
        { x1: 2, y1: 10, x2: 2, y2: 11 },
      ]),
    );
  });

  it('draws only the perimeter of a block, nothing inside it', () => {
    const grid = gridFromRows(['.RR........', '.RR........', 'BBBBBBBBBBB']);

    const outline = selectionOutline(grid, selectionAt(grid, { x: 1, y: 8 }));

    expect(outline).toHaveLength(8);
    for (const segment of outline) {
      const vertical = segment.x1 === segment.x2;
      const onPerimeter = vertical
        ? segment.x1 === 1 || segment.x1 === 3
        : segment.y1 === 8 || segment.y1 === 10;
      expect(onPerimeter).toBe(true);
    }
  });

  it('uses the right edge of the grid as a border', () => {
    const grid = gridFromRows(['.........RR']);

    const outline = selectionOutline(grid, selectionAt(grid, { x: 10, y: 10 }));

    expect(outline).toContainEqual({ x1: 11, y1: 10, x2: 11, y2: 11 });
    expect(outline).toHaveLength(6);
  });

  it('draws nothing for an empty or single-bubble selection, as paintEvent did', () => {
    const grid = gridFromRows(['GGB........']);

    expect(selectionOutline(grid, [])).toEqual([]);
    expect(selectionOutline(grid, [{ x: 2, y: 10 }])).toEqual([]);
  });
});

describe('bubbleScale', () => {
  it('follows (1 - step / NUM_SCALE_STEPS)^2', () => {
    expect(bubbleScale(0)).toBe(1);
    expect(bubbleScale(5)).toBeCloseTo(0.25, 12);
    expect(bubbleScale(9)).toBeCloseTo(0.01, 12);
    expect(bubbleScale(4.5)).toBeCloseTo(0.3025, 12);
  });

  it('clamps steps outside the range', () => {
    expect(bubbleScale(-3)).toBe(1);
    expect(bubbleScale(25)).toBe(0);
  });
});
