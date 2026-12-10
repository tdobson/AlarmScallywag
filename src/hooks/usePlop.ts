/**
 * @fileoverview One game of Plop for the UI: the engine state, the column being aimed at (with
 * what a drop there would do), the game-over flag and the animation loop.
 *
 * Input: a press (or the mouse) aims at a column and shows where the bubble would land; sliding
 * aims elsewhere; letting go drops it. Letting go off the board cancels: that is not a move.
 * When a drop ends the game the board freezes until restart(), so the caller can show the result.
 */
import * as Haptics from 'expo-haptics';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { advanceAnimations, isAnimating } from '@/core/blubbels/engine';
import { createRng } from '@/core/blubbels/rng';
import { dropAt, dropPreview, matchingColumns, newPlopGame } from '@/core/plop/engine';
import type { DropPreview, DropResult, PlopState } from '@/types/plop.types';
import { useAnimationLoop } from './useAnimationLoop';

export interface UsePlopOptions {
  /** Seed for the bubbles. Defaults to Date.now(). Only read on the first render. */
  seed?: number;
  /** Set false for no movement at all (tests, reduced motion). Default true. */
  animate?: boolean;
  /** Start from this state instead of a new game (tests and previews). First render only. */
  initialState?: PlopState;
  /** A light haptic tick on every drop. Default true. */
  haptics?: boolean;
  /** Called after every drop with the points it scored (0 when nothing popped). */
  onMove?: (points: number) => void;
  /** Called once when a drop ends the game, after onMove, with the final score. */
  onGameOver?: (score: number) => void;
}

export interface PlopGameOver {
  score: number;
}

export interface PlopController {
  state: PlopState;
  score: number;
  /** Set when the game has ended; input is ignored until restart(). */
  over: PlopGameOver | null;
  /** True while bubbles are moving or popping. */
  animating: boolean;
  /** The column a press or the mouse is over, or null. */
  aim: number | null;
  /** What a drop at `aim` would do, or null (no aim, or that column is full). */
  preview: DropPreview | null;
  /** Columns whose top bubble has the waiting colour. */
  matching: number[];
  /** A press, slide or hover over a column; null when it leaves the board. */
  aimAt: (column: number | null) => void;
  /** Let go over a column (drop) or off the board (null, cancelled). True when a drop happened. */
  release: (column: number | null) => boolean;
  restart: () => void;
}

interface PlopView {
  state: PlopState;
  aim: number | null;
  over: PlopGameOver | null;
}

function dropHaptic(): void {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  } catch {
    // No haptics on this device: the drop still counts.
  }
}

/** The drop a release makes, or null: off the board, a full column, or the game is over. */
function tryDrop(view: PlopView, column: number | null, animate: boolean): DropResult | null {
  if (view.over !== null || column === null) return null;
  return dropAt(view.state, column, { animate });
}

/** Haptics and the caller's callbacks after a drop. */
function announce(result: DropResult, options: UsePlopOptions): void {
  if (options.haptics ?? true) dropHaptic();
  options.onMove?.(result.points);
  if (result.gameOver) options.onGameOver?.(result.state.score);
}

function advanceView(view: PlopView, dtMs: number): PlopView {
  const state = advanceAnimations(view.state, dtMs);
  return state === view.state ? view : { ...view, state };
}

export function usePlop(options: UsePlopOptions = {}): PlopController {
  const [rng] = useState(() => createRng(options.seed ?? Date.now()));
  const [view, setView] = useState<PlopView>(() => ({
    state: options.initialState ?? newPlopGame(rng, { animate: options.animate ?? true }),
    aim: null,
    over: null,
  }));
  const viewRef = useRef(view);
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const commit = useCallback((next: PlopView) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const aimAt = useCallback(
    (column: number | null) => {
      const current = viewRef.current;
      const aim = current.over === null ? column : null;
      if (aim !== current.aim) commit({ ...current, aim });
    },
    [commit],
  );

  const release = useCallback(
    (column: number | null) => {
      const current = viewRef.current;
      const result = tryDrop(current, column, optionsRef.current.animate ?? true);
      if (result === null) {
        if (current.aim !== null) commit({ ...current, aim: null });
        return false;
      }
      const over = result.gameOver ? { score: result.state.score } : null;
      commit({ state: result.state, aim: null, over });
      announce(result, optionsRef.current);
      return true;
    },
    [commit],
  );

  const restart = useCallback(() => {
    const animate = optionsRef.current.animate ?? true;
    commit({ state: newPlopGame(rng, { animate }), aim: null, over: null });
  }, [commit, rng]);

  const animating = isAnimating(view.state);
  useAnimationLoop(animating, viewRef, commit, advanceView);

  const { state, aim } = view;
  const preview = useMemo(() => (aim === null ? null : dropPreview(state, aim)), [state, aim]);
  const matching = useMemo(() => matchingColumns(state), [state]);

  return {
    state,
    score: state.score,
    over: view.over,
    animating,
    aim,
    preview,
    matching,
    aimAt,
    release,
    restart,
  };
}
