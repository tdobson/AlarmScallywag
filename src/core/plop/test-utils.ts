/**
 * @fileoverview Test helpers for Plop: build a resting game from readable rows (see the Blubbels
 * test-utils for the letters) and a queue of letters. Only imported by tests.
 */
import { gridFromRows } from '@/core/blubbels/test-utils';
import type { PlopColor, PlopState } from '@/types/plop.types';

const LETTER_COLORS: Record<string, PlopColor> = { G: 1, B: 2, R: 3, O: 4, Y: 5 };

/** A resting Plop state from rows (bottom rows last, see gridFromRows) and a queue like 'GBR'. */
export function plopFromRows(rows: string[], queue: string, score = 0): PlopState {
  const grid = gridFromRows(rows);
  const maxId = Math.max(0, ...grid.flat().map((bubble) => bubble.id));
  return {
    grid,
    score,
    queue: [...queue].map((letter) => {
      const color = LETTER_COLORS[letter];
      if (color === undefined) throw new Error(`Unknown bubble letter "${letter}"`);
      return color;
    }),
    nextId: maxId + 1,
    popped: [],
  };
}
