/**
 * @fileoverview The metal ball of the alarm switch (Switch.qml): tap it to toggle, or drag it
 * along the track (x 1..118); on release it rolls to the nearer end over 200 ms (InOutQuad).
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, type PanResponderGestureState } from 'react-native';
import { SWITCH, USE_NATIVE_DRIVER } from './geometry';
import { TAP_SLOP_PX } from './spinner-math';
import { useLatest } from './useLatest';

/** Knob x for a switch state: on = left (covering "OFF"), off = right (covering "ON"). */
export function knobRestX(on: boolean): number {
  return on ? SWITCH.knob.onX : SWITCH.knob.offX;
}

export function clampKnobX(x: number): number {
  return Math.min(SWITCH.knob.offX, Math.max(SWITCH.knob.onX, x));
}

/** Where a released knob rolls to: the nearer end. */
export function knobSettlesOn(x: number): boolean {
  return x < (SWITCH.knob.onX + SWITCH.knob.offX) / 2;
}

export interface SwitchKnobOptions {
  value: boolean;
  onValueChange: (value: boolean) => void;
  scale: number;
}

export interface SwitchKnob {
  /** Screen pixels, for `transform: [{ translateX }]`. */
  translateX: Animated.AnimatedInterpolation<number>;
  panHandlers: ReturnType<typeof PanResponder.create>['panHandlers'];
}

function isTap(gesture: PanResponderGestureState): boolean {
  return Math.abs(gesture.dx) < TAP_SLOP_PX && Math.abs(gesture.dy) < TAP_SLOP_PX;
}

export function useSwitchKnob({ value, onValueChange, scale }: SwitchKnobOptions): SwitchKnob {
  const knobX = useRef(new Animated.Value(knobRestX(value))).current;
  /** Where the knob is resting or rolling to, in artboard pixels. */
  const restX = useRef(knobRestX(value));
  const dragStartX = useRef(restX.current);
  const latest = useLatest({ value, onValueChange, scale });

  const rollTo = useCallback(
    (on: boolean) => {
      restX.current = knobRestX(on);
      Animated.timing(knobX, {
        toValue: restX.current,
        duration: SWITCH.durationMs,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
    [knobX],
  );

  useEffect(() => {
    rollTo(value);
  }, [value, rollTo]);

  const panHandlers = useMemo(() => {
    const draggedX = (gesture: PanResponderGestureState) =>
      clampKnobX(dragStartX.current + gesture.dx / latest.current.scale);
    const finish = (gesture: PanResponderGestureState) => {
      const { value: current, onValueChange: emit } = latest.current;
      const next = isTap(gesture) ? !current : knobSettlesOn(draggedX(gesture));
      rollTo(next);
      if (next !== current) {
        emit(next);
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        knobX.stopAnimation();
        dragStartX.current = restX.current;
      },
      onPanResponderMove: (_event, gesture) => knobX.setValue(draggedX(gesture)),
      onPanResponderRelease: (_event, gesture) => finish(gesture),
      onPanResponderTerminate: (_event, gesture) => finish(gesture),
    }).panHandlers;
  }, [knobX, latest, rollTo]);

  const translateX = useMemo(
    () => knobX.interpolate({ inputRange: [0, 1], outputRange: [0, scale] }),
    [knobX, scale],
  );
  return { translateX, panHandlers };
}
