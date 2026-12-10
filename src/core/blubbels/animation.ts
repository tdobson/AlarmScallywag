/**
 * @fileoverview animationStep() from legacy/maemo/src/modules/blubbels.cpp, made frame-rate
 * independent. Internal: the public functions are advanceAnimations and isAnimating in engine.ts.
 *
 * The original ran a 50 ms QTimer: every tick, offset -= speed and speed *= 1.7. For a step of
 * k ticks (k = dtMs / 50, any real number) the same curve gives
 *   distance = speed * (1.7^k - 1) / (1.7 - 1),  speed' = speed * 1.7^k,
 * which is exactly one C++ tick when k = 1 and adds up the same however the time is split.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { ANIMATION } from '@/constants/blubbels';
import type { Bubble, PoppedBubble } from '@/types/blubbels.types';

/** The curve for one time step, worked out once per frame. */
export interface TickCurve {
  /** Time step in 50 ms ticks. */
  ticks: number;
  /** 1.7^ticks: how much the speed grows. */
  growth: number;
  /** (1.7^ticks - 1) / (1.7 - 1): distance travelled per unit of starting speed. Exactly 1 for one tick. */
  distanceFactor: number;
}

interface Axis {
  offset: number;
  speed: number;
}

export function tickCurve(dtMs: number): TickCurve {
  const ticks = dtMs / ANIMATION.TICK_MS;
  const growth = ANIMATION.ACCELERATION ** ticks;
  return { ticks, growth, distanceFactor: (growth - 1) / (ANIMATION.ACCELERATION - 1) };
}

export function bubbleIsAnimating(bubble: Bubble): boolean {
  return bubble.xOffset !== 0 || bubble.yOffset !== 0 || bubble.scaleStep > 0;
}

/**
 * One axis. When the offset reaches or passes 0 in the direction of travel it lands on exactly 0
 * and the speed is cleared. An offset with no speed would never arrive, so it lands at once.
 */
function advanceAxis(offset: number, speed: number, curve: TickCurve): Axis {
  if (offset === 0) return { offset, speed };
  const next = offset - speed * curve.distanceFactor;
  const arrived = speed === 0 || (speed > 0 && next <= 0) || (speed < 0 && next >= 0);
  return arrived ? { offset: 0, speed: 0 } : { offset: next, speed: speed * curve.growth };
}

/** Advances one bubble; returns the same object when it is at rest. */
export function advanceBubble(bubble: Bubble, curve: TickCurve): Bubble {
  if (!bubbleIsAnimating(bubble)) return bubble;
  const x = advanceAxis(bubble.xOffset, bubble.xSpeed, curve);
  const y = advanceAxis(bubble.yOffset, bubble.ySpeed, curve);
  return {
    ...bubble,
    xOffset: x.offset,
    xSpeed: x.speed,
    yOffset: y.offset,
    ySpeed: y.speed,
    scaleStep: Math.max(0, bubble.scaleStep - curve.ticks),
  };
}

/** Moves pop effects on and drops the finished ones. */
export function advancePopped(popped: PoppedBubble[], dtMs: number): PoppedBubble[] {
  if (popped.length === 0) return popped;
  const step = dtMs / ANIMATION.POP_MS;
  return popped
    .map((effect) => ({ ...effect, progress: effect.progress + step }))
    .filter((effect) => effect.progress < 1);
}
