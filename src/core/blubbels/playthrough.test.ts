/**
 * @fileoverview Whole-game properties of popAt: it never mutates its input, ids stay unique over
 * many moves, and a seeded game plays out the same way every time.
 */
import { GRID_SIZE } from '@/constants/blubbels';
import type { BlubbelsState, Cell } from '@/types/blubbels.types';
import { findCluster, newGame, popAt, selectionAt } from './engine';
import { createRng } from './rng';
import { bubblesOf, deepFreeze, snapshot } from './test-utils';

describe('popAt over whole games', () => {
  it('never mutates the state it is given', () => {
    // Arrange
    const state = deepFreeze(newGame(createRng(5)));
    const before = snapshot(state);
    const cell = firstMove(state);

    // Act
    const result = popAt(state, cell, createRng(6));

    // Assert
    expect(result.removed).toBeGreaterThan(1);
    expect(snapshot(state)).toEqual(before);
  });

  it('keeps every id unique over a long game', () => {
    let state = newGame(createRng(11), { animate: false });
    const rng = createRng(12);

    for (let move = 0; move < 40 && hasAnyMove(state); move++) {
      state = popAt(state, firstMove(state), rng, { animate: false }).state;
      const ids = bubblesOf(state.grid).map(({ bubble }) => bubble.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(Math.max(...ids)).toBeLessThan(state.nextId);
    }
  });

  it('plays the same game twice from the same seed', () => {
    expect(playGame(77)).toEqual(playGame(77));
    expect(playGame(77)).not.toEqual(playGame(78));
  });
});

/** The first cell (column by column) that is part of a cluster. */
function firstMove(state: BlubbelsState): Cell {
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (selectionAt(state.grid, { x, y }).length > 0) {
        return { x, y };
      }
    }
  }
  return { x: -1, y: -1 };
}

function hasAnyMove(state: BlubbelsState): boolean {
  return firstMove(state).x >= 0;
}

/** Plays a seeded game, always taking the biggest cluster, and returns the final state. */
function playGame(seed: number): BlubbelsState {
  const rng = createRng(seed);
  let state = newGame(rng);
  for (let move = 0; move < 30 && hasAnyMove(state); move++) {
    state = popAt(state, biggestMove(state), rng).state;
  }
  return state;
}

function biggestMove(state: BlubbelsState): Cell {
  let best: Cell = firstMove(state);
  let bestSize = 0;
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      const size = findCluster(state.grid, { x, y }).length;
      if (size > bestSize) {
        best = { x, y };
        bestSize = size;
      }
    }
  }
  return best;
}
