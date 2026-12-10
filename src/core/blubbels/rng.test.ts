/**
 * @fileoverview Tests for the seeded random numbers behind Blubbels.
 */
import { NUM_COLORS } from '@/constants/blubbels';
import { createRng, randomColor, randomInt } from './rng';

function draw(seed: number, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng());
}

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    // Arrange, Act
    const first = draw(42, 50);
    const second = draw(42, 50);

    // Assert
    expect(first).toEqual(second);
  });

  it('gives different sequences for different seeds', () => {
    expect(draw(1, 10)).not.toEqual(draw(2, 10));
  });

  it('stays in [0, 1)', () => {
    const values = draw(7, 5000);

    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });

  it('is roughly uniform', () => {
    const values = draw(1234, 10000);
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;

    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('accepts clock-sized and fractional seeds', () => {
    const clock = draw(1_765_000_000_123, 3);
    const fractional = draw(12.75, 3);

    for (const value of [...clock, ...fractional]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('randomInt', () => {
  it('maps [0, 1) onto 0..n-1 with floor', () => {
    expect(randomInt(() => 0, 11)).toBe(0);
    expect(randomInt(() => 0.5, 11)).toBe(5);
    expect(randomInt(() => 0.999999, 11)).toBe(10);
  });

  it('clamps a misbehaving rng into range', () => {
    expect(randomInt(() => 1, 11)).toBe(10);
    expect(randomInt(() => -0.2, 11)).toBe(0);
  });
});

describe('randomColor', () => {
  it('is 1 + floor(rng * NUM_COLORS), like the C++ Bubble constructor call', () => {
    expect(randomColor(() => 0)).toBe(1);
    expect(randomColor(() => 0.19999)).toBe(1);
    expect(randomColor(() => 0.2)).toBe(2);
    expect(randomColor(() => 0.5)).toBe(3);
    expect(randomColor(() => 0.79)).toBe(4);
    expect(randomColor(() => 0.999999)).toBe(5);
  });

  it('never returns empty or an out-of-range colour', () => {
    expect(randomColor(() => 1)).toBe(5);
    expect(randomColor(() => -1)).toBe(1);
  });

  it('uses every colour about equally often', () => {
    // Arrange
    const rng = createRng(99);
    const counts = new Array<number>(NUM_COLORS + 1).fill(0);

    // Act
    for (let i = 0; i < 5000; i++) {
      counts[randomColor(rng)]++;
    }

    // Assert
    expect(counts[0]).toBe(0);
    for (let color = 1; color <= NUM_COLORS; color++) {
      expect(counts[color]).toBeGreaterThan(850);
      expect(counts[color]).toBeLessThan(1150);
    }
  });
});
