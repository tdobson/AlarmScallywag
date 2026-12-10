/**
 * @fileoverview useAlarmBackground: calls back when the app goes to the background, only while
 * active. What the session makes of it (full volume, or giving up past the timeout) is tested in
 * src/core/alarm/session.test.ts and src/state/AlarmSessionProvider.test.tsx.
 */
import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useAlarmBackground } from './useAlarmBackground';

let listeners: ((state: AppStateStatus) => void)[];
let removed: number;

function emit(state: AppStateStatus) {
  for (const listener of [...listeners]) {
    listener(state);
  }
}

beforeEach(() => {
  listeners = [];
  removed = 0;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const typed = listener as (state: AppStateStatus) => void;
    listeners.push(typed);
    return {
      remove: () => {
        removed++;
        listeners = listeners.filter((l) => l !== typed);
      },
    };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useAlarmBackground', () => {
  it('calls back on going to the background, not on other changes', () => {
    const onBackground = jest.fn();
    renderHook(() => useAlarmBackground(true, onBackground));

    emit('inactive');
    emit('active');
    expect(onBackground).not.toHaveBeenCalled();
    emit('background');
    expect(onBackground).toHaveBeenCalledTimes(1);
  });

  it('does not listen while inactive, and stops listening when the ring ends', () => {
    const onBackground = jest.fn();
    const { rerender, unmount } = renderHook(
      ({ active }: { active: boolean }) => useAlarmBackground(active, onBackground),
      { initialProps: { active: false } },
    );
    emit('background');
    expect(listeners).toHaveLength(0);

    rerender({ active: true });
    emit('background');
    rerender({ active: false });
    emit('background');
    unmount();

    expect(onBackground).toHaveBeenCalledTimes(1);
    expect(removed).toBe(1);
  });

  it('calls the latest callback, without subscribing again', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = renderHook(
      ({ callback }: { callback: () => void }) => useAlarmBackground(true, callback),
      { initialProps: { callback: first } },
    );

    rerender({ callback: second });
    emit('background');

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(listeners).toHaveLength(1);
  });
});
