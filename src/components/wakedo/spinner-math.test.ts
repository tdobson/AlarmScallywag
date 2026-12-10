/**
 * @fileoverview The wrapping wheel maths behind TimeSpinner.
 */
import {
  flickTarget,
  HOLD_STILL_MS,
  nearestPositionOf,
  releaseVelocity,
  settleDurationMs,
  tapStep,
  WHEEL_STEP_PX,
  wheelSlots,
  wheelStep,
  wrapIndex,
} from './spinner-math';

describe('wrapIndex', () => {
  it('wraps both ways round the wheel', () => {
    expect(wrapIndex(60, 60)).toBe(0);
    expect(wrapIndex(-1, 60)).toBe(59);
    expect(wrapIndex(23.6, 24)).toBe(0);
    expect(wrapIndex(-25, 24)).toBe(23);
  });
});

describe('nearestPositionOf', () => {
  it('goes the short way round', () => {
    expect(nearestPositionOf(0, 58, 60)).toBe(60);
    expect(nearestPositionOf(59, 1, 60)).toBe(-1);
    expect(nearestPositionOf(30, 0, 60)).toBe(30);
    expect(nearestPositionOf(5, 121, 60)).toBe(125);
  });
});

describe('flickTarget', () => {
  it('rounds to the nearest item when released still', () => {
    expect(flickTarget(7.4, 0)).toBe(7);
  });

  it('carries on in the direction of the flick', () => {
    expect(flickTarget(7, 0.02)).toBeGreaterThan(7);
    expect(flickTarget(7, -0.02)).toBeLessThan(7);
  });
});

describe('releaseVelocity', () => {
  it('turns a finger moving up into a wheel moving to larger numbers', () => {
    expect(releaseVelocity(-0.62, 62, 10)).toBeCloseTo(0.01);
  });

  it('does not fling when the finger was held still before letting go', () => {
    expect(releaseVelocity(-2, 62, HOLD_STILL_MS + 1)).toBe(0);
  });
});

describe('settleDurationMs', () => {
  it('uses a short snap when there is no speed', () => {
    expect(settleDurationMs(0.3, 0)).toBe(220);
  });

  it('stays within sensible bounds', () => {
    expect(settleDurationMs(40, 0.001)).toBe(1600);
    expect(settleDurationMs(0.1, 1)).toBe(200);
  });
});

describe('tapStep', () => {
  it('steps back above the band, on below it, and ignores the centre', () => {
    expect(tapStep(143 - 62, 143, 62)).toBe(-1);
    expect(tapStep(143 + 62, 143, 62)).toBe(1);
    expect(tapStep(150, 143, 62)).toBe(0);
  });
});

describe('wheelStep', () => {
  it('turns one notch into one step', () => {
    expect(wheelStep(0, 100)).toEqual({ steps: 1, rest: 0 });
    expect(wheelStep(20, -120)).toEqual({ steps: -1, rest: 0 });
  });

  it('adds up small trackpad deltas', () => {
    const first = wheelStep(0, WHEEL_STEP_PX * 0.6);
    expect(first.steps).toBe(0);
    const second = wheelStep(first.rest, WHEEL_STEP_PX * 0.6);
    expect(second.steps).toBe(1);
    expect(second.rest).toBeCloseTo(WHEEL_STEP_PX * 0.2);
  });
});

describe('wheelSlots', () => {
  it('pads both ends with wrapped labels and unique keys', () => {
    const slots = wheelSlots(24, 3);
    expect(slots.map((slot) => slot.label).slice(0, 5)).toEqual([21, 22, 23, 0, 1]);
    expect(slots.map((slot) => slot.label).slice(-4)).toEqual([23, 0, 1, 2]);
    expect(slots).toHaveLength(30);
    expect(new Set(slots.map((slot) => slot.key)).size).toBe(30);
  });
});
