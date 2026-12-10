/**
 * @fileoverview Maths for the circular number wheel (Spinner.qml is a wrapping PathView).
 * Positions are in items and unbounded: position p shows item wrapIndex(p, count) in the
 * highlight band, so the wheel can turn past 59 to 0 without jumping.
 */

/** How far a flick carries on, in items per (items per ms) of release speed. */
export const FLICK_PROJECTION_MS = 350;
/** Movement (px) below which a touch counts as a tap. */
export const TAP_SLOP_PX = 6;
/** Wheel pixels per one-item step (mouse wheels send about 100 per notch). */
export const WHEEL_STEP_PX = 50;
/** Line-mode wheel events (Firefox) are converted at this many pixels per line. */
export const WHEEL_LINE_PX = 40;

/** Index 0..count-1 of the item nearest to position p. */
export function wrapIndex(position: number, count: number): number {
  const rounded = Math.round(position);
  return ((rounded % count) + count) % count;
}

/** The position equivalent to `index` (mod count) that is closest to `from`. */
export function nearestPositionOf(index: number, from: number, count: number): number {
  const base = Math.round(from);
  let diff = (((index - base) % count) + count) % count;
  if (diff > count / 2) {
    diff -= count;
  }
  return base + diff;
}

/** A finger held still this long before letting go stops the wheel instead of flicking it. */
export const HOLD_STILL_MS = 80;

/**
 * Release speed in items per ms (positive = towards larger numbers, i.e. finger moving up).
 * PanResponder keeps the speed of the last move, so a pause before release must zero it here.
 */
export function releaseVelocity(
  vyPxPerMs: number,
  itemPx: number,
  msSinceLastMove: number,
): number {
  if (msSinceLastMove > HOLD_STILL_MS || itemPx <= 0) {
    return 0;
  }
  return -vyPxPerMs / itemPx;
}

/** Where a flick released at `position` with `velocity` (items per ms) comes to rest. */
export function flickTarget(position: number, velocity: number): number {
  return Math.round(position + velocity * FLICK_PROJECTION_MS);
}

/**
 * Duration of the settle animation (ease-out cubic). Its starting speed is 3 * distance / duration,
 * so matching it to the release speed keeps the wheel moving without a jolt.
 */
export function settleDurationMs(distance: number, velocity: number): number {
  const speed = Math.abs(velocity);
  if (speed < 0.0005) {
    return 220;
  }
  return Math.min(1600, Math.max(200, (3 * Math.abs(distance)) / speed));
}

/** Tapping the item above the centre steps back one, below steps on one, the centre does nothing. */
export function tapStep(tapY: number, centerY: number, itemHeight: number): -1 | 0 | 1 {
  const offset = (tapY - centerY) / itemHeight;
  if (offset <= -0.5) {
    return -1;
  }
  if (offset >= 0.5) {
    return 1;
  }
  return 0;
}

/**
 * One wheel event. A mouse notch (a big delta) is one step; small trackpad deltas add up until
 * they reach a notch. Positive steps (scrolling down) move to larger numbers.
 */
export function wheelStep(accumulated: number, delta: number): { steps: number; rest: number } {
  if (Math.abs(delta) >= WHEEL_STEP_PX) {
    return { steps: Math.sign(delta), rest: 0 };
  }
  const total = accumulated + delta;
  const steps = Math.trunc(total / WHEEL_STEP_PX);
  return { steps, rest: total - steps * WHEEL_STEP_PX };
}

export interface WheelSlot {
  key: string;
  label: number;
}

/**
 * The slots a wrapping wheel renders: all count items plus `pad` copies on each side, so the
 * view never runs out of numbers while it is between 59 and 0.
 */
export function wheelSlots(count: number, pad: number): WheelSlot[] {
  const slots: WheelSlot[] = [];
  for (let i = -pad; i < count + pad; i++) {
    slots.push({ key: `slot${i}`, label: ((i % count) + count) % count });
  }
  return slots;
}
