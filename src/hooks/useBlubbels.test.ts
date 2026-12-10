/**
 * @fileoverview useBlubbels: a tap selects and a second tap pops, a mouse hovers and clicks,
 * undo and restart, game over, and the requestAnimationFrame loop.
 */
import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { allCells, LAST_PAIR, nearlyFinishedGame } from '@/components/blubbels/test-boards';
import { findCluster, selectionAt } from '@/core/blubbels/engine';
import type { BubbleColor, Cell, Grid } from '@/types/blubbels.types';
import { frameDelta, type UseBlubbelsOptions, useBlubbels } from './useBlubbels';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const STILL: UseBlubbelsOptions = { seed: 1, animate: false };

function sortCells(cells: readonly Cell[]): Cell[] {
  return [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
}

/** The first cell (column by column) whose cluster has at least `size` bubbles. */
function clusterCell(grid: Grid, size = 2): Cell {
  const cell = allCells().find((c) => selectionAt(grid, c).length >= size);
  if (cell === undefined) throw new Error('No cluster on this board');
  return cell;
}

/** A cell holding a bubble with no same-coloured neighbour. */
function loneCell(grid: Grid): Cell {
  const cell = allCells().find(
    (c) => grid[c.x][c.y].color !== 0 && findCluster(grid, c).length === 1,
  );
  if (cell === undefined) throw new Error('No single bubble on this board');
  return cell;
}

function colors(grid: Grid): BubbleColor[][] {
  return grid.map((column) => column.map((bubble) => bubble.color));
}

afterEach(() => {
  jest.clearAllMocks();
});

describe('useBlubbels with touch', () => {
  it('selects a cluster on the first tap and pops it on the second', () => {
    const onMove = jest.fn();
    const { result } = renderHook(() => useBlubbels({ ...STILL, onMove }));
    const cell = clusterCell(result.current.state.grid);
    const cluster = selectionAt(result.current.state.grid, cell);

    act(() => result.current.tapCell(cell));

    expect(sortCells(result.current.selection)).toEqual(sortCells(cluster));
    expect(result.current.score).toBe(0);
    expect(onMove).not.toHaveBeenCalled();

    act(() => result.current.tapCell(cell));

    const points = cluster.length * cluster.length;
    expect(result.current.score).toBe(points);
    expect(result.current.selection).toEqual([]);
    expect(result.current.canUndo).toBe(true);
    expect(onMove).toHaveBeenCalledWith(points);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('selects the other cluster when a tap lands outside the selection', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const grid = result.current.state.grid;
    const first = clusterCell(grid);
    const firstCluster = selectionAt(grid, first);
    const other = allCells().find(
      (c) =>
        selectionAt(grid, c).length >= 2 && !firstCluster.some((f) => f.x === c.x && f.y === c.y),
    );
    if (other === undefined) throw new Error('Need two clusters');

    act(() => result.current.tapCell(first));
    act(() => result.current.tapCell(other));

    expect(sortCells(result.current.selection)).toEqual(sortCells(selectionAt(grid, other)));
    expect(result.current.score).toBe(0);
  });

  it('clears the selection on a single bubble or outside the grid', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const grid = result.current.state.grid;

    act(() => result.current.tapCell(clusterCell(grid)));
    act(() => result.current.tapCell(loneCell(grid)));
    expect(result.current.selection).toEqual([]);

    act(() => result.current.tapCell(clusterCell(grid)));
    act(() => result.current.tapCell(null));
    expect(result.current.selection).toEqual([]);
    expect(result.current.score).toBe(0);
  });

  it('skips the haptic when asked to', () => {
    const { result } = renderHook(() => useBlubbels({ ...STILL, haptics: false }));
    const cell = clusterCell(result.current.state.grid);

    act(() => result.current.tapCell(cell));
    act(() => result.current.tapCell(cell));

    expect(result.current.score).toBeGreaterThan(0);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});

describe('useBlubbels with a mouse', () => {
  it('selects on hover and keeps the selection while the pointer stays inside it', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const grid = result.current.state.grid;
    const cell = clusterCell(grid);
    const cluster = selectionAt(grid, cell);
    const elsewhereInside = cluster.find((c) => c.x !== cell.x || c.y !== cell.y);
    if (elsewhereInside === undefined) throw new Error('Cluster too small');

    act(() => result.current.hoverCell(cell));
    const selected = result.current.selection;
    act(() => result.current.hoverCell(elsewhereInside));

    expect(sortCells(selected)).toEqual(sortCells(cluster));
    expect(result.current.selection).toBe(selected);
  });

  it('clears the selection over a single bubble and off the bubbles', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const grid = result.current.state.grid;

    act(() => result.current.hoverCell(clusterCell(grid)));
    act(() => result.current.hoverCell(loneCell(grid)));
    expect(result.current.selection).toEqual([]);

    act(() => result.current.hoverCell(clusterCell(grid)));
    act(() => result.current.hoverCell(null));
    expect(result.current.selection).toEqual([]);
  });

  it('pops on click and then selects what is under the pointer', () => {
    const onMove = jest.fn();
    const { result } = renderHook(() => useBlubbels({ ...STILL, onMove }));
    const cell = clusterCell(result.current.state.grid);
    const size = selectionAt(result.current.state.grid, cell).length;

    act(() => result.current.hoverCell(cell));
    act(() => result.current.clickCell(cell));

    expect(onMove).toHaveBeenCalledWith(size * size);
    const expected = selectionAt(result.current.state.grid, cell);
    expect(sortCells(result.current.selection)).toEqual(sortCells(expected));
  });

  it('treats a click with no hover first as a hover', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const cell = clusterCell(result.current.state.grid);

    act(() => result.current.clickCell(cell));

    expect(result.current.selection.length).toBeGreaterThanOrEqual(2);
    expect(result.current.score).toBe(0);
  });
});

describe('useBlubbels undo and restart', () => {
  it('undoes the last move once', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const before = colors(result.current.state.grid);
    const cell = clusterCell(result.current.state.grid);

    act(() => result.current.tapCell(cell));
    act(() => result.current.tapCell(cell));
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.undo());

    expect(result.current.score).toBe(0);
    expect(colors(result.current.state.grid)).toEqual(before);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.selection).toEqual([]);
  });

  it('starts a new game on restart', () => {
    const { result } = renderHook(() => useBlubbels(STILL));
    const before = colors(result.current.state.grid);
    const cell = clusterCell(result.current.state.grid);
    act(() => result.current.tapCell(cell));
    act(() => result.current.tapCell(cell));

    act(() => result.current.restart());

    expect(result.current.score).toBe(0);
    expect(result.current.canUndo).toBe(false);
    expect(colors(result.current.state.grid)).not.toEqual(before);
    expect(result.current.state.grid.flat().every((bubble) => bubble.color !== 0)).toBe(true);
  });

  it('plays the same board for the same seed', () => {
    const a = renderHook(() => useBlubbels({ seed: 42, animate: false }));
    const b = renderHook(() => useBlubbels({ seed: 42, animate: false }));
    const c = renderHook(() => useBlubbels({ seed: 43, animate: false }));

    expect(colors(a.result.current.state.grid)).toEqual(colors(b.result.current.state.grid));
    expect(colors(a.result.current.state.grid)).not.toEqual(colors(c.result.current.state.grid));
  });
});

describe('useBlubbels game over', () => {
  it('reports the score after the last move and then freezes the board', () => {
    const calls: string[] = [];
    const onMove = jest.fn((points: number) => calls.push(`move ${points}`));
    const onGameOver = jest.fn((score: number) => calls.push(`over ${score}`));
    const { result } = renderHook(() =>
      useBlubbels({ ...STILL, initialState: nearlyFinishedGame(), onMove, onGameOver }),
    );

    act(() => result.current.tapCell(LAST_PAIR));
    act(() => result.current.tapCell(LAST_PAIR));

    expect(calls).toEqual(['move 4', 'over 4']);
    expect(result.current.over).toEqual({ score: 4 });
    expect(result.current.canUndo).toBe(false);

    const frozen = result.current.state;
    act(() => result.current.tapCell({ x: 0, y: 5 }));
    act(() => result.current.hoverCell({ x: 0, y: 5 }));
    act(() => result.current.undo());
    expect(result.current.state).toBe(frozen);
    expect(result.current.selection).toEqual([]);
    expect(onGameOver).toHaveBeenCalledTimes(1);

    act(() => result.current.restart());
    expect(result.current.over).toBeNull();
    expect(result.current.score).toBe(0);
  });

  it('plays a seeded game to the end through taps', () => {
    const onGameOver = jest.fn();
    const { result } = renderHook(() => useBlubbels({ seed: 7, animate: false, onGameOver }));

    for (let move = 0; move < 1000 && result.current.over === null; move++) {
      const cell = clusterCell(result.current.state.grid);
      act(() => result.current.tapCell(cell));
      act(() => result.current.tapCell(cell));
    }

    expect(result.current.over).not.toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(result.current.score);
  });
});

describe('useBlubbels animation', () => {
  let nextFrame = 1;
  const frames = new Map<number, ReturnType<typeof setTimeout>>();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      const id = nextFrame++;
      frames.set(
        id,
        setTimeout(() => {
          frames.delete(id);
          callback(Date.now());
        }, 16),
      );
      return id;
    });
    jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => {
      if (typeof id !== 'number') return;
      clearTimeout(frames.get(id));
      frames.delete(id);
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    frames.clear();
  });

  it('slides a new game in frame by frame and stops when everything has landed', () => {
    const { result } = renderHook(() => useBlubbels({ seed: 3 }));
    const start = result.current.state.grid[0][0].xOffset;
    expect(result.current.animating).toBe(true);

    act(() => jest.advanceTimersByTime(48));
    const moving = result.current.state.grid[0][0].xOffset;
    expect(moving).toBeLessThan(start);
    expect(moving).toBeGreaterThan(0);

    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.animating).toBe(false);
    expect(result.current.state.grid.flat().every((bubble) => bubble.xOffset === 0)).toBe(true);
    expect(frames.size).toBe(0);
  });

  it('animates a pop and lets the pop effect finish', () => {
    const { result } = renderHook(() => useBlubbels({ seed: 3 }));
    act(() => jest.advanceTimersByTime(2000));
    const cell = clusterCell(result.current.state.grid);

    act(() => result.current.tapCell(cell));
    act(() => result.current.tapCell(cell));
    expect(result.current.animating).toBe(true);
    expect(result.current.state.popped.length).toBeGreaterThanOrEqual(2);

    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.animating).toBe(false);
    expect(result.current.state.popped).toEqual([]);
  });

  it('stops asking for frames when unmounted', () => {
    const { unmount } = renderHook(() => useBlubbels({ seed: 3 }));
    act(() => jest.advanceTimersByTime(16));

    unmount();

    expect(frames.size).toBe(0);
  });
});

describe('frameDelta', () => {
  it('uses a nominal first frame, the real gap after that, and caps long stalls', () => {
    expect(frameDelta(null, 5000)).toBe(16);
    expect(frameDelta(1000, 1017)).toBe(17);
    expect(frameDelta(1000, 9000)).toBe(100);
    expect(frameDelta(1000, 900)).toBe(0);
  });
});
