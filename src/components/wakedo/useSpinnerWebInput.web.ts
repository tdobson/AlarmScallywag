/**
 * @fileoverview Mouse wheel and arrow keys for a TimeSpinner in the browser. Down (or scrolling
 * down) moves to the next number, as Keys.onDownPressed: incrementCurrentIndex() in Spinner.qml.
 */
import { type RefObject, useEffect } from 'react';
import type { View } from 'react-native';
import { WHEEL_LINE_PX, wheelStep } from './spinner-math';
import { useLatest } from './useLatest';

const KEY_STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

export function useSpinnerWebInput(
  ref: RefObject<View | null>,
  step: (delta: number) => void,
): void {
  const stepRef = useLatest(step);
  useEffect(() => {
    const node: unknown = ref.current;
    if (typeof HTMLElement === 'undefined' || !(node instanceof HTMLElement)) {
      return;
    }
    let accumulated = 0;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * WHEEL_LINE_PX : event.deltaY;
      const { steps, rest } = wheelStep(accumulated, delta);
      accumulated = rest;
      if (steps !== 0) {
        stepRef.current(steps);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const delta = KEY_STEPS[event.key];
      if (delta === undefined) {
        return;
      }
      event.preventDefault();
      stepRef.current(delta);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('keydown', onKeyDown);
    return () => {
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, stepRef]);
}
