/**
 * @fileoverview The frame loop the board games share (Blubbels and Plop): while something moves,
 * advance the game by the real time between frames and commit the result.
 */
import { useEffect } from 'react';

/** Assumed length of the first frame of an animation, before there are two timestamps. */
const FIRST_FRAME_MS = 16;
/** Longest step one frame may take, so a stall (tab in the background) does not jump. */
const MAX_FRAME_MS = 100;

/** Frame step in ms from two requestAnimationFrame timestamps, capped to a sane range. */
export function frameDelta(previous: number | null, now: number): number {
  if (previous === null) return FIRST_FRAME_MS;
  return Math.min(MAX_FRAME_MS, Math.max(0, now - previous));
}

/**
 * Runs requestAnimationFrame while `animating` is true, advancing the view by the real time
 * between frames. The loop keeps asking for frames until a render reports that nothing moves,
 * so a move that lands while the last frame is settling never leaves bubbles stuck mid-air.
 * `advance` must return the same object when nothing changed.
 */
export function useAnimationLoop<View>(
  animating: boolean,
  viewRef: { current: View },
  commit: (next: View) => void,
  advance: (view: View, dtMs: number) => View,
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
      const next = advance(current, dt);
      if (next !== current) {
        commit(next);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animating, viewRef, commit, advance]);
}
