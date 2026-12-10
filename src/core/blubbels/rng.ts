/**
 * @fileoverview Seeded random numbers so Blubbels games are reproducible in tests.
 * STUB: implement (mulberry32 or similar). Production code seeds from the clock.
 */
import type { Rng } from '@/types/blubbels.types';

export function createRng(_seed: number): Rng {
  throw new Error('not implemented');
}

/** A random colour 1..NUM_COLORS, like Bubble(double(rand())/(RAND_MAX+1.0)*num_colors+1). */
export function randomColor(_rng: Rng): 1 | 2 | 3 | 4 | 5 {
  throw new Error('not implemented');
}
