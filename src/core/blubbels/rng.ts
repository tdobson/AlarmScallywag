/**
 * @fileoverview Seeded random numbers so Blubbels games are reproducible in tests.
 * The generator is mulberry32 (public domain, Tommy Ettinger): small, fast and good enough
 * for a bubble game. Production code seeds it from the clock, e.g. createRng(Date.now()),
 * as the original did with srand(time(0)).
 */
import { NUM_COLORS } from '@/constants/blubbels';
import type { Rng } from '@/types/blubbels.types';

const COLORS = [1, 2, 3, 4, 5] as const;

/** A seeded random source in [0, 1). Any number works as a seed (only its low 32 bits count). */
export function createRng(seed: number): Rng {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** floor(rng() * n), clamped to 0..n-1 so a misbehaving rng can never index out of range. */
export function randomInt(rng: Rng, n: number): number {
  const value = Math.floor(rng() * n);
  return Math.min(n - 1, Math.max(0, value));
}

/** A random colour 1..NUM_COLORS, like Bubble(double(rand())/(RAND_MAX+1.0)*num_colors+1). */
export function randomColor(rng: Rng): 1 | 2 | 3 | 4 | 5 {
  return COLORS[randomInt(rng, NUM_COLORS)];
}
