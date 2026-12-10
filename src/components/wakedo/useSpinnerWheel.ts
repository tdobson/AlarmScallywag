/**
 * @fileoverview The motion of a TimeSpinner wheel: drag with momentum and snap, tap above or below
 * the centre to step, animated steps (keys, mouse wheel) and instant steps (screen readers).
 * The position is in items and unbounded; it is folded back into 0..count-1 whenever it settles.
 *
 * This runs on the JS driver on purpose: grabbing a spinning wheel needs its exact position
 * at that moment, which a native-driven value cannot give synchronously.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  type AccessibilityActionEvent,
  Animated,
  Easing,
  type GestureResponderEvent,
  PanResponder,
  type PanResponderGestureState,
} from 'react-native';
import { SPINNER } from './geometry';
import {
  flickTarget,
  nearestPositionOf,
  releaseVelocity,
  settleDurationMs,
  TAP_SLOP_PX,
  tapStep,
  wrapIndex,
} from './spinner-math';
import { useLatest } from './useLatest';

/** Copies of the wheel rendered beyond each end (enough to fill the window above and below). */
export const WHEEL_PAD = 3;
const STEP_MS = 180;
const A11Y_STEPS: Record<string, number> = { increment: 1, decrement: -1 };

export interface SpinnerWheelOptions {
  count: number;
  value: number;
  onChange: (value: number) => void;
  onMovingChange?: (moving: boolean) => void;
  scale: number;
}

export interface SpinnerWheel {
  translateY: Animated.AnimatedInterpolation<number>;
  panHandlers: ReturnType<typeof PanResponder.create>['panHandlers'];
  /** Animated step by `delta` items (keyboard, mouse wheel). */
  step: (delta: number) => void;
  onAccessibilityAction: (event: AccessibilityActionEvent) => void;
}

function isTap(gesture: PanResponderGestureState): boolean {
  return Math.abs(gesture.dx) < TAP_SLOP_PX && Math.abs(gesture.dy) < TAP_SLOP_PX;
}

export function useSpinnerWheel(options: SpinnerWheelOptions): SpinnerWheel {
  const { count, value, scale } = options;
  const position = useRef(new Animated.Value(value)).current;
  /** Live position, kept by a listener. */
  const live = useRef(value);
  /** Where the wheel rests or is heading. */
  const target = useRef(value);
  const moving = useRef(false);
  const drag = useRef({ start: value, tapY: 0, lastMoveAt: 0 });
  const latest = useLatest(options);

  useEffect(() => {
    const id = position.addListener((state) => {
      live.current = state.value;
    });
    return () => position.removeListener(id);
  }, [position]);

  const setMoving = useCallback(
    (next: boolean) => {
      if (moving.current !== next) {
        moving.current = next;
        latest.current.onMovingChange?.(next);
      }
    },
    [latest],
  );

  const settle = useCallback(() => {
    const { count: n, value: current, onChange } = latest.current;
    const index = wrapIndex(target.current, n);
    target.current = index;
    position.setValue(index);
    setMoving(false);
    if (index !== current) {
      onChange(index);
    }
  }, [latest, position, setMoving]);

  const animateTo = useCallback(
    (to: number, duration: number) => {
      target.current = to;
      setMoving(true);
      Animated.timing(position, {
        toValue: to,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) {
          settle();
        }
      });
    },
    [position, setMoving, settle],
  );

  const step = useCallback(
    (delta: number) => animateTo(Math.round(target.current) + delta, STEP_MS),
    [animateTo],
  );

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      const delta = A11Y_STEPS[event.nativeEvent.actionName];
      if (delta === undefined) {
        return;
      }
      position.stopAnimation();
      target.current = Math.round(target.current) + delta;
      settle();
    },
    [position, settle],
  );

  // Follow the controlled value (history picks, DST corrections) unless the user is turning it.
  useEffect(() => {
    if (moving.current || wrapIndex(target.current, count) === value) {
      return;
    }
    animateTo(nearestPositionOf(value, target.current, count), STEP_MS * 2);
  }, [value, count, animateTo]);

  const panHandlers = useMemo(() => {
    const release = (gesture: PanResponderGestureState) => {
      const itemPx = SPINNER.itemHeight * latest.current.scale;
      if (isTap(gesture)) {
        const delta = tapStep(
          drag.current.tapY / latest.current.scale,
          SPINNER.centerY,
          SPINNER.itemHeight,
        );
        animateTo(Math.round(drag.current.start) + delta, STEP_MS);
        return;
      }
      const from = live.current;
      const velocity = releaseVelocity(gesture.vy, itemPx, Date.now() - drag.current.lastMoveAt);
      const to = flickTarget(from, velocity);
      animateTo(to, settleDurationMs(to - from, velocity));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event: GestureResponderEvent) => {
        position.stopAnimation();
        drag.current = {
          start: live.current,
          tapY: event.nativeEvent.locationY,
          lastMoveAt: Date.now(),
        };
        target.current = live.current;
        setMoving(true);
      },
      onPanResponderMove: (_event, gesture) => {
        const itemPx = SPINNER.itemHeight * latest.current.scale;
        drag.current.lastMoveAt = Date.now();
        position.setValue(drag.current.start - gesture.dy / itemPx);
      },
      onPanResponderRelease: (_event, gesture) => release(gesture),
      onPanResponderTerminate: (_event, gesture) => release(gesture),
    }).panHandlers;
  }, [animateTo, latest, position, setMoving]);

  const translateY = useMemo(() => {
    const top = (SPINNER.centerY - SPINNER.itemHeight / 2 - WHEEL_PAD * SPINNER.itemHeight) * scale;
    return Animated.modulo(position, count).interpolate({
      inputRange: [0, 1],
      outputRange: [top, top - SPINNER.itemHeight * scale],
    });
  }, [position, count, scale]);

  return { translateY, panHandlers, step, onAccessibilityAction };
}
