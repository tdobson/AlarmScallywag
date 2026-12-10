/**
 * @fileoverview One Blubbels game for the UI: the engine state, the current selection, the
 * game-over flag and the animation loop. Input follows GameWidget in
 * legacy/maemo/src/modules/blubbels.cpp:
 *
 * - Touch (tapCell): the first tap selects a cluster, a second tap inside it pops it.
 * - Mouse (hoverCell, clickCell): hovering selects, the selection stays while the pointer is
 *   inside it, single bubbles are never selected; a click on the selection pops it and then
 *   selects whatever is under the pointer, as the desktop build did after a release.
 *
 * When a pop ends the game the board freezes (no input) until restart(), so the caller can
 * show the result first. The original restarted at once behind a message box.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  advanceAnimations,
  isAnimating,
  newGame,
  popAt,
  selectionAt,
  undoMove,
} from '@/core/blubbels/engine';
import { createRng } from '@/core/blubbels/rng';
import type { BlubbelsState, Cell, Rng } from '@/types/blubbels.types';

export interface UseBlubbelsOptions {
  /** Seed for the bubble colours. Defaults to Date.now(). Only read on the first render. */
  seed?: number;
  /** Set false for no movement at all (tests, reduced motion). Default true. */
  animate?: boolean;
  /** Start from this state instead of a new game (tests and previews). First render only. */
  initialState?: BlubbelsState;
  /** A light haptic tick on every pop. Default true. */
  haptics?: boolean;
  /** Called after every pop with the points it scored (n * n). */
  onMove?: (points: number) => void;
  /** Called once when a pop leaves no cluster, after onMove, with the final score. */
  onGameOver?: (score: number) => void;
}

export interface GameOver {
  score: number;
}

export interface BlubbelsController {
  state: BlubbelsState;
  /** The selected cluster (2 or more cells) or []. */
  selection: Cell[];
  score: number;
  /** Set when the game has ended; input is ignored until restart(). */
  over: GameOver | null;
  canUndo: boolean;
  /** True while bubbles are moving or popping. */
  animating: boolean;
  /** Touch or pen tap. null (outside the grid or an empty cell) clears the selection. */
  tapCell: (cell: Cell | null) => void;
  /** Mouse moved over a cell, or off the bubbles (null), with no button held. */
  hoverCell: (cell: Cell | null) => void;
  /** Mouse click (button released) on a cell. */
  clickCell: (cell: Cell | null) => void;
  undo: () => void;
  restart: () => void;
}

interface GameView {
  state: BlubbelsState;
  selection: Cell[];
  over: GameOver | null;
}

/** Assumed length of the first frame of an animation, before there are two timestamps. */
const FIRST_FRAME_MS = 16;
/** Longest step one frame may take, so a stall (tab in the background) does not jump. */
const MAX_FRAME_MS = 100;

function containsCell(cells: readonly Cell[], cell: Cell): boolean {
  return cells.some((c) => c.x === cell.x && c.y === cell.y);
}

function sameSelection(a: readonly Cell[], b: readonly Cell[]): boolean {
  return a.length === b.length && a.every((cell) => containsCell(b, cell));
}

function popHaptic(): void {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  } catch {
    // No haptics on this device: the pop is still a pop.
  }
}

/** Frame step in ms from two requestAnimationFrame timestamps, capped to a sane range. */
export function frameDelta(previous: number | null, now: number): number {
  if (previous === null) return FIRST_FRAME_MS;
  return Math.min(MAX_FRAME_MS, Math.max(0, now - previous));
}

export function useBlubbels(options: UseBlubbelsOptions = {}): BlubbelsController {
  const [rng] = useState<Rng>(() => createRng(options.seed ?? Date.now()));
  const [view, setView] = useState<GameView>(() => ({
    state: options.initialState ?? newGame(rng, { animate: options.animate ?? true }),
    selection: [],
    over: null,
  }));
  const viewRef = useRef(view);
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const commit = useCallback((next: GameView) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const engineOptions = useCallback(() => ({ animate: optionsRef.current.animate ?? true }), []);

  const select = useCallback(
    (cell: Cell | null) => {
      const current = viewRef.current;
      const selection = cell === null ? [] : selectionAt(current.state.grid, cell);
      if (!sameSelection(selection, current.selection)) {
        commit({ ...current, selection });
      }
    },
    [commit],
  );

  const pop = useCallback(
    (cell: Cell, reselect: boolean) => {
      const current = viewRef.current;
      const result = popAt(current.state, cell, rng, engineOptions());
      if (result.removed === 0) return;
      const over = result.gameOver ? { score: result.state.score } : null;
      const selection: Cell[] =
        reselect && over === null ? selectionAt(result.state.grid, cell) : [];
      commit({ state: result.state, selection, over });
      const { haptics, onMove, onGameOver } = optionsRef.current;
      if (haptics ?? true) popHaptic();
      onMove?.(result.points);
      if (over !== null) onGameOver?.(over.score);
    },
    [commit, engineOptions, rng],
  );

  const tapCell = useCallback(
    (cell: Cell | null) => {
      const current = viewRef.current;
      if (current.over !== null) return;
      if (cell !== null && containsCell(current.selection, cell)) {
        pop(cell, false);
        return;
      }
      select(cell);
    },
    [pop, select],
  );

  const hoverCell = useCallback(
    (cell: Cell | null) => {
      const current = viewRef.current;
      if (current.over !== null) return;
      if (cell !== null && containsCell(current.selection, cell)) return;
      select(cell);
    },
    [select],
  );

  const clickCell = useCallback(
    (cell: Cell | null) => {
      const current = viewRef.current;
      if (current.over !== null) return;
      if (cell !== null && containsCell(current.selection, cell)) {
        pop(cell, true);
        return;
      }
      // The pointer was not over a selection (no hover first): treat the click as a hover.
      select(cell);
    },
    [pop, select],
  );

  const undo = useCallback(() => {
    const current = viewRef.current;
    if (current.over !== null || current.state.undo === null) return;
    commit({ state: undoMove(current.state, engineOptions()), selection: [], over: null });
  }, [commit, engineOptions]);

  const restart = useCallback(() => {
    commit({ state: newGame(rng, engineOptions()), selection: [], over: null });
  }, [commit, engineOptions, rng]);

  const animating = isAnimating(view.state);
  useAnimationLoop(animating, viewRef, commit);

  return {
    state: view.state,
    selection: view.selection,
    score: view.state.score,
    over: view.over,
    canUndo: view.over === null && view.state.undo !== null,
    animating,
    tapCell,
    hoverCell,
    clickCell,
    undo,
    restart,
  };
}

/**
 * Runs requestAnimationFrame while `animating` is true, advancing the state by the real time
 * between frames. The loop keeps asking for frames until a render reports that nothing moves,
 * so a pop that lands while the last frame is settling never leaves bubbles stuck mid-air.
 */
function useAnimationLoop(
  animating: boolean,
  viewRef: { current: GameView },
  commit: (next: GameView) => void,
): void {
  useEffect(() => {
    if (!animating) return undefined;
    let previous: number | null = null;
    let frame = 0;
    const step = (timestamp: number) => {
      const now = typeof timestamp === 'number' ? timestamp : Date.now();
      const dt = frameDelta(previous, now);
      previous = now;
      const current = viewRef.current;
      const state = advanceAnimations(current.state, dt);
      if (state !== current.state) {
        commit({ ...current, state });
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animating, viewRef, commit]);
}
