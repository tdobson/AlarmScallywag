/**
 * @fileoverview usePlop: aiming shows a preview, letting go drops, letting go off the board
 * cancels, a full column is not a move, the end of a game, and restart.
 */
import { act, renderHook } from '@testing-library/react-native';
import { GRID_SIZE } from '@/constants/blubbels';
import { PLOP_BAG_SIZE } from '@/constants/plop';
import { plopFromRows } from '@/core/plop/test-utils';
import { type UsePlopOptions, usePlop } from './usePlop';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const STILL: UsePlopOptions = { seed: 1, animate: false };

/** Column 0 is full; G waits, and GGG sits on the bottom row of columns 1 to 3. */
function board() {
  const rows = Array.from({ length: GRID_SIZE }, (_, y) => `${y % 2 ? 'R' : 'B'}..........`);
  rows[GRID_SIZE - 1] = 'BGGG.......';
  return plopFromRows(rows, 'GB');
}

describe('usePlop', () => {
  it('aims at a column and previews the drop without moving anything', () => {
    const onMove = jest.fn();
    const { result } = renderHook(() => usePlop({ ...STILL, initialState: board(), onMove }));

    act(() => result.current.aimAt(4));

    expect(result.current.aim).toBe(4);
    expect(result.current.preview?.points).toBe(16);
    expect(result.current.state.queue).toHaveLength(2);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('drops on release, reports the points and clears the aim', () => {
    const onMove = jest.fn();
    const { result } = renderHook(() => usePlop({ ...STILL, initialState: board(), onMove }));

    act(() => result.current.aimAt(4));
    let dropped = false;
    act(() => {
      dropped = result.current.release(4);
    });

    expect(dropped).toBe(true);
    expect(onMove).toHaveBeenCalledWith(16);
    expect(result.current.score).toBe(16);
    expect(result.current.aim).toBeNull();
    expect(result.current.preview).toBeNull();
  });

  it('cancels when let go off the board, and a full column is not a move', () => {
    const onMove = jest.fn();
    const { result } = renderHook(() => usePlop({ ...STILL, initialState: board(), onMove }));

    act(() => result.current.aimAt(4));
    act(() => {
      result.current.release(null);
    });
    act(() => {
      result.current.release(0);
    });

    expect(onMove).not.toHaveBeenCalled();
    expect(result.current.aim).toBeNull();
    expect(result.current.state.queue).toHaveLength(2);
  });

  it('ends the game on the last bubble, once, and then ignores input until restart', () => {
    const onGameOver = jest.fn();
    const initialState = plopFromRows(['B..........'], 'R', 40);
    const { result } = renderHook(() => usePlop({ ...STILL, initialState, onGameOver }));

    act(() => {
      result.current.release(5);
    });
    act(() => result.current.aimAt(6));
    act(() => {
      result.current.release(6);
    });

    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(40);
    expect(result.current.over).toEqual({ score: 40 });
    expect(result.current.aim).toBeNull();

    act(() => result.current.restart());
    expect(result.current.over).toBeNull();
    expect(result.current.score).toBe(0);
    expect(result.current.state.queue).toHaveLength(PLOP_BAG_SIZE);
  });

  it('lists the column tops that match the waiting bubble', () => {
    const { result } = renderHook(() => usePlop({ ...STILL, initialState: board() }));

    expect(result.current.matching).toEqual([1, 2, 3]);
  });
});
