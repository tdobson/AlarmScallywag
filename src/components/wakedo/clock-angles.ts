/**
 * @fileoverview Clock hand angles (as the bindings in Clock2.qml) and the spring settings that
 * reproduce its SpringAnimations.
 *
 * Qt 4.7 SpringAnimation steps every 16 ms with v += spring * diff - damping * v (damping capped
 * at 1) and x += v * 0.016. As a continuous spring with mass 1 that is
 * stiffness = spring / 0.016 and damping = damping / 0.016, which is what Animated.spring takes.
 *
 * Ported from EvilAlarm's qml/Clock2.qml: Olli Savolainen's Wakedo clock (2011, GPL-2.0-or-later),
 * built on the Qt clocks example, Copyright (C) 2011 Nokia Corporation and/or its subsidiary(-ies),
 * BSD licence (the full notice is in CREDITS.md).
 * SPDX-License-Identifier: GPL-2.0-or-later AND BSD-3-Clause
 */
import type { AlarmTime } from '@/types/alarm.types';

export interface HandSpring {
  stiffness: number;
  damping: number;
}

const QT_STEP_S = 0.016;

function fromQt(spring: number, damping: number): HandSpring {
  return { stiffness: spring / QT_STEP_S, damping: Math.min(damping, 1) / QT_STEP_S };
}

export const HAND_SPRINGS = {
  /** spring: 70; damping: 0.6. Snappy, overshoots each tick and bounces back. */
  second: fromQt(70, 0.6),
  /** spring: 2; damping: 0.2. Softer, slower, a small overshoot. */
  minute: fromQt(2, 0.2),
  /** spring: 15; damping: 6 (Qt caps damping at 1). Critically damped, no overshoot. */
  hour: fromQt(15, 6),
  /** The alarm hand uses the hour hand's spring. */
  alarm: fromQt(15, 6),
} as const satisfies Record<string, HandSpring>;

function mod360(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** clock.hours * 30 + clock.minutes * 0.5, kept in 0..360. */
export function hourAngle(hours: number, minutes: number): number {
  return mod360(hours * 30 + minutes * 0.5);
}

export function minuteAngle(minutes: number): number {
  return minutes * 6;
}

export function secondAngle(seconds: number): number {
  return seconds * 6;
}

export interface HandAngles {
  hour: number;
  minute: number;
  second: number;
}

export function handAngles(now: Date): HandAngles {
  return {
    hour: hourAngle(now.getHours(), now.getMinutes()),
    minute: minuteAngle(now.getMinutes()),
    second: secondAngle(now.getSeconds()),
  };
}

export function alarmAngle(alarm: AlarmTime): number {
  return hourAngle(alarm.hours, alarm.minutes);
}

/**
 * The next cumulative angle for a hand at `current` (any number of turns) heading for `target`
 * (0..360). Like SpringAnimation's `modulus: 360` it takes the short way round, so 354 -> 0 moves
 * forward 6 degrees instead of spinning back 354. Keeping the angle cumulative (never wrapping
 * it back to 0..360) is what lets the spring cross 12 o'clock smoothly.
 */
export function nextCumulativeAngle(current: number, target: number): number {
  let diff = mod360(target - current);
  if (diff > 180) {
    diff -= 360;
  }
  return current + diff;
}
