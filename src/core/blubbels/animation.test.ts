/**
 * @fileoverview Tests for advanceAnimations and isAnimating: the original 50 ms tick curve
 * (0.07 cells, then times 1.7 every tick), frame-rate independence, landing exactly on 0,
 * grow-in steps and pop effects.
 */
import { ANIMATION, GRID_SIZE, NUM_SCALE_STEPS } from '@/constants/blubbels';
import type { BlubbelsState, Bubble } from '@/types/blubbels.types';
import { advanceAnimations, isAnimating, newGame } from './engine';
import { createRng } from './rng';
import { deepFreeze, snapshot, stateFromRows } from './test-utils';

const TICK = ANIMATION.TICK_MS;
const SPEED = ANIMATION.INITIAL_SPEED;

/** A resting board with the bubble at (0, 10) patched. */
function withBubble(patch: Partial<Bubble>): BlubbelsState {
  const state = stateFromRows(['GB.........']);
  state.grid[0][10] = { ...state.grid[0][10], ...patch };
  return state;
}

function moving(state: BlubbelsState): Bubble {
  return state.grid[0][10];
}

function advanceTimes(state: BlubbelsState, dtMs: number, times: number): BlubbelsState {
  let next = state;
  for (let i = 0; i < times; i++) {
    next = advanceAnimations(next, dtMs);
  }
  return next;
}

/** One animationStep() for one axis, exactly as the C++ wrote it. */
function cppTick(offset: number, speed: number): { offset: number; speed: number } {
  const nextOffset = offset - speed;
  const nextSpeed = speed * 1.7;
  const landed = (nextSpeed > 0 && nextOffset <= 0) || (nextSpeed < 0 && nextOffset >= 0);
  return landed ? { offset: 0, speed: 0 } : { offset: nextOffset, speed: nextSpeed };
}

describe('advanceAnimations: nothing to do', () => {
  it('returns the same object when nothing is animating', () => {
    const state = stateFromRows(['GB.........']);

    expect(advanceAnimations(state, TICK)).toBe(state);
  });

  it('returns the same object for a zero or negative time step', () => {
    const state = withBubble({ xOffset: 1, xSpeed: SPEED });

    expect(advanceAnimations(state, 0)).toBe(state);
    expect(advanceAnimations(state, -16)).toBe(state);
  });
});

describe('advanceAnimations: the 50 ms tick', () => {
  it('moves 0.07 cells on the first tick and speeds up by 1.7', () => {
    // Arrange
    const state = withBubble({ xOffset: 1, xSpeed: SPEED });

    // Act
    const once = moving(advanceAnimations(state, TICK));
    const twice = moving(advanceTimes(state, TICK, 2));

    // Assert
    expect(once.xOffset).toBeCloseTo(0.93, 12);
    expect(once.xSpeed).toBeCloseTo(0.119, 12);
    expect(twice.xOffset).toBeCloseTo(0.811, 12);
    expect(twice.xSpeed).toBeCloseTo(0.2023, 12);
  });

  it('matches the C++ animationStep() exactly, tick for tick', () => {
    // Arrange: the slide-in distance of a new game
    let expected: { offset: number; speed: number } = { offset: GRID_SIZE + 0.5, speed: SPEED };
    let state = withBubble({ xOffset: expected.offset, xSpeed: expected.speed });

    for (let tick = 1; tick <= 10; tick++) {
      // Act
      expected = cppTick(expected.offset, expected.speed);
      state = advanceAnimations(state, TICK);

      // Assert
      expect(moving(state).xOffset).toBe(expected.offset);
      expect(moving(state).xSpeed).toBe(expected.speed);
    }
  });

  it('lands exactly on 0 after five ticks for one cell, then stops', () => {
    const state = withBubble({ yOffset: 1, ySpeed: SPEED });

    const fourTicks = advanceTimes(state, TICK, 4);
    const fiveTicks = advanceAnimations(fourTicks, TICK);

    expect(moving(fourTicks).yOffset).toBeCloseTo(0.26479, 12);
    expect(moving(fiveTicks).yOffset).toBe(0);
    expect(moving(fiveTicks).ySpeed).toBe(0);
    expect(isAnimating(fiveTicks)).toBe(false);
    expect(advanceAnimations(fiveTicks, TICK)).toBe(fiveTicks);
  });

  it('lands exactly on 0 when moving the other way (undo)', () => {
    const state = withBubble({ xOffset: -1, xSpeed: -SPEED });

    const fourTicks = advanceTimes(state, TICK, 4);
    const fiveTicks = advanceAnimations(fourTicks, TICK);

    expect(moving(fourTicks).xOffset).toBeCloseTo(-0.26479, 12);
    expect(moving(fiveTicks).xOffset).toBe(0);
    expect(moving(fiveTicks).xSpeed).toBe(0);
  });

  it('slides a new game in over nine ticks (450 ms)', () => {
    const state = newGame(createRng(8));

    expect(isAnimating(advanceTimes(state, TICK, 8))).toBe(true);
    expect(isAnimating(advanceTimes(state, TICK, 9))).toBe(false);
  });

  it('moves both axes at once for a diagonal move', () => {
    const state = withBubble({ xOffset: 1, xSpeed: SPEED, yOffset: 2, ySpeed: SPEED });

    const after = moving(advanceAnimations(state, TICK));

    expect(after.xOffset).toBeCloseTo(0.93, 12);
    expect(after.yOffset).toBeCloseTo(1.93, 12);
  });

  it('stops an offset that has no speed instead of animating forever', () => {
    const state = withBubble({ xOffset: 0.5, xSpeed: 0 });

    expect(moving(advanceAnimations(state, TICK)).xOffset).toBe(0);
  });
});

describe('advanceAnimations: frame-rate independence', () => {
  const start = withBubble({ xOffset: 5, xSpeed: SPEED, yOffset: -4, ySpeed: -SPEED });

  it.each([
    [2, 25],
    [10, 5],
    [3, 50 / 3],
  ])('gives the same result for %i steps of %d ms as for one 50 ms tick', (steps, dtMs) => {
    // Act
    const small = moving(advanceTimes(start, dtMs, steps));
    const big = moving(advanceAnimations(start, TICK));

    // Assert
    expect(Math.abs(small.xOffset - big.xOffset)).toBeLessThan(1e-9);
    expect(Math.abs(small.xSpeed - big.xSpeed)).toBeLessThan(1e-9);
    expect(Math.abs(small.yOffset - big.yOffset)).toBeLessThan(1e-9);
    expect(Math.abs(small.ySpeed - big.ySpeed)).toBeLessThan(1e-9);
  });

  it('gives the same curve over several ticks at 60 fps-ish steps', () => {
    const fine = moving(advanceTimes(start, 10, 15));
    const coarse = moving(advanceTimes(start, TICK, 3));

    expect(Math.abs(fine.xOffset - coarse.xOffset)).toBeLessThan(1e-9);
  });

  it('settles everything after a very long step (the app was in the background)', () => {
    const state = newGame(createRng(4));

    const after = advanceAnimations(state, 60_000);

    expect(isAnimating(after)).toBe(false);
    for (const bubble of after.grid.flat()) {
      expect(bubble).toMatchObject({ xOffset: 0, yOffset: 0, scaleStep: 0 });
    }
  });
});

describe('advanceAnimations: growing and popping', () => {
  it('counts the scale step down by one per tick and by fractions in between', () => {
    const state = withBubble({ scaleStep: NUM_SCALE_STEPS - 1 });

    expect(moving(advanceAnimations(state, TICK)).scaleStep).toBe(8);
    expect(moving(advanceAnimations(state, TICK / 2)).scaleStep).toBe(8.5);
    expect(moving(advanceTimes(state, TICK, 9)).scaleStep).toBe(0);
  });

  it('never takes the scale step below 0', () => {
    const state = withBubble({ scaleStep: 0.5 });

    const after = advanceAnimations(state, TICK);

    expect(moving(after).scaleStep).toBe(0);
    expect(isAnimating(after)).toBe(false);
  });

  it('runs pop effects for POP_MS and then drops them', () => {
    // Arrange
    const state: BlubbelsState = {
      ...stateFromRows(['GB.........']),
      popped: [{ id: 9, color: 3, x: 1, y: 2, progress: 0 }],
    };

    // Act
    const half = advanceAnimations(state, ANIMATION.POP_MS / 2);
    const done = advanceAnimations(half, ANIMATION.POP_MS / 2);

    // Assert
    expect(half.popped).toEqual([{ id: 9, color: 3, x: 1, y: 2, progress: 0.5 }]);
    expect(done.popped).toEqual([]);
    expect(isAnimating(done)).toBe(false);
  });
});

describe('advanceAnimations: immutability and sharing', () => {
  it('never mutates the state it is given', () => {
    const state = deepFreeze(newGame(createRng(6)));
    const before = snapshot(state);

    advanceAnimations(state, 33);

    expect(snapshot(state)).toEqual(before);
  });

  it('reuses resting columns and bubbles so the UI can skip them', () => {
    const state = withBubble({ xOffset: 1, xSpeed: SPEED });

    const after = advanceAnimations(state, TICK);

    expect(after.grid[1]).toBe(state.grid[1]);
    expect(after.grid[0]).not.toBe(state.grid[0]);
    expect(after.grid[0][9]).toBe(state.grid[0][9]);
  });
});

describe('isAnimating', () => {
  it('is false for a board at rest', () => {
    expect(isAnimating(stateFromRows(['GB.........']))).toBe(false);
  });

  it.each([
    ['an x offset', { xOffset: 0.5, xSpeed: SPEED }],
    ['a y offset', { yOffset: -0.5, ySpeed: -SPEED }],
    ['a scale step', { scaleStep: 3 }],
  ])('is true for %s', (_label, patch: Partial<Bubble>) => {
    expect(isAnimating(withBubble(patch))).toBe(true);
  });

  it('is true while a pop effect runs', () => {
    const state: BlubbelsState = {
      ...stateFromRows(['GB.........']),
      popped: [{ id: 1, color: 1, x: 0, y: 0, progress: 0.9 }],
    };

    expect(isAnimating(state)).toBe(true);
  });
});
