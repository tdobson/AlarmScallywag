/**
 * @fileoverview The two wheels report one time and one "moving" flag.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useSpinnerHandlers } from './useSpinnerHandlers';

describe('useSpinnerHandlers', () => {
  it('is moving while either wheel moves', () => {
    const onMovingChange = jest.fn();
    const { result } = renderHook(() =>
      useSpinnerHandlers({ hours: 7, minutes: 30 }, jest.fn(), onMovingChange),
    );

    act(() => result.current.onHourMoving(true));
    act(() => result.current.onMinuteMoving(true));
    act(() => result.current.onHourMoving(false));
    expect(onMovingChange.mock.calls).toEqual([[true]]);

    act(() => result.current.onMinuteMoving(false));
    expect(onMovingChange.mock.calls).toEqual([[true], [false]]);
  });

  it('picks up a new time from the parent', () => {
    const onChangeTime = jest.fn();
    const { result, rerender } = renderHook(
      ({ hours }: { hours: number }) =>
        useSpinnerHandlers({ hours, minutes: 30 }, onChangeTime, undefined),
      { initialProps: { hours: 7 } },
    );

    rerender({ hours: 22 });
    act(() => result.current.onMinuteChange(45));

    expect(onChangeTime).toHaveBeenLastCalledWith({ hours: 22, minutes: 45 });
  });
});
