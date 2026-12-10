/**
 * @fileoverview A clock hand angle that springs to each new target and always takes the short
 * way round (SpringAnimation with modulus: 360). It starts at 12 o'clock, so on mount the hands
 * swing into place, as they did when Clock2.qml first read the time.
 *
 * Ported from EvilAlarm's qml/Clock2.qml: Olli Savolainen's Wakedo clock (2011, GPL-2.0-or-later),
 * built on the Qt clocks example, Copyright (C) 2011 Nokia Corporation and/or its subsidiary(-ies),
 * BSD licence (the full notice is in CREDITS.md).
 * SPDX-License-Identifier: GPL-2.0-or-later AND BSD-3-Clause
 */
import { useEffect, useMemo, useRef } from 'react';
import { Animated } from 'react-native';
import { type HandSpring, nextCumulativeAngle } from './clock-angles';
import { USE_NATIVE_DRIVER } from './geometry';

/** Returns a rotation for a transform, e.g. `{ rotate: useSpringAngle(90, spring) }`. */
export function useSpringAngle(
  target: number,
  spring: HandSpring,
): Animated.AnimatedInterpolation<string> {
  const value = useRef(new Animated.Value(0)).current;
  const cumulative = useRef(0);
  const { stiffness, damping } = spring;

  useEffect(() => {
    const next = nextCumulativeAngle(cumulative.current, target);
    if (next === cumulative.current) {
      return;
    }
    cumulative.current = next;
    Animated.spring(value, {
      toValue: next,
      stiffness,
      damping,
      mass: 1,
      restDisplacementThreshold: 0.01,
      restSpeedThreshold: 0.01,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [target, stiffness, damping, value]);

  return useMemo(
    () => value.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }),
    [value],
  );
}
