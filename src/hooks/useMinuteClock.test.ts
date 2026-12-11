/**
 * @fileoverview useMinuteClock: a new time just after each minute starts, and straight away when
 * the app is back in front.
 */
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { msToNextMinute, useMinuteClock } from './useMinuteClock';

describe('msToNextMinute', () => {
  it('waits until just after the next minute starts', () => {
    expect(msToNextMinute(new Date(2026, 11, 10, 7, 0, 0, 0))).toBe(60_050);
    expect(msToNextMinute(new Date(2026, 11, 10, 7, 0, 59, 900))).toBe(150);
  });
});

describe('useMinuteClock', () => {
  let listeners: ((state: AppStateStatus) => void)[];

  beforeEach(() => {
    listeners = [];
    jest.useFakeTimers({ now: new Date(2026, 11, 10, 7, 0, 30) });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      const typed = listener as (state: AppStateStatus) => void;
      listeners.push(typed);
      return { remove: () => undefined };
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('moves on when the next minute starts, not before', () => {
    const { result } = renderHook(() => useMinuteClock());
    expect(result.current.getMinutes()).toBe(0);

    act(() => jest.advanceTimersByTime(29_000));
    expect(result.current.getMinutes()).toBe(0);

    act(() => jest.advanceTimersByTime(1_100));
    expect(result.current.getMinutes()).toBe(1);

    act(() => jest.advanceTimersByTime(60_000));
    expect(result.current.getMinutes()).toBe(2);
  });

  it('catches up at once when the app comes back to the foreground', () => {
    const { result } = renderHook(() => useMinuteClock());
    jest.setSystemTime(new Date(2026, 11, 10, 9, 15, 10));

    act(() => {
      for (const listener of listeners) {
        listener('active');
      }
    });

    expect(result.current.getHours()).toBe(9);
    expect(result.current.getMinutes()).toBe(15);
  });
});
