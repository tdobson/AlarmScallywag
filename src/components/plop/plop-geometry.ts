/**
 * @fileoverview Pixel geometry for the Plop board: the Blubbels board (boardGeometry) with a strip
 * above it where the waiting bubble hangs over the column being aimed at. Pure functions.
 */

import { type BoardGeometry, boardGeometry } from '@/components/blubbels/board-geometry';
import { GRID_SIZE } from '@/constants/blubbels';

export interface PlopGeometry {
  board: BoardGeometry;
  /** Height of the strip above the board, in pixels. */
  strip: number;
  /** Width of the whole thing (the board's side). */
  width: number;
  /** Strip plus board. */
  height: number;
}

/** The strip is a little taller than one cell so the waiting bubble has room. */
const STRIP_CELLS = 1.25;

/** How tall strip plus board is for a board of side 1, so a layout can solve for the side. */
export const PLOP_HEIGHT_PER_SIDE = 1 + STRIP_CELLS / GRID_SIZE;

export function plopGeometry(side: number): PlopGeometry {
  const board = boardGeometry(side);
  const strip = Math.round(board.pitch * STRIP_CELLS);
  return { board, strip, width: board.size, height: board.size + strip };
}

/**
 * The column under a point (pixels from the left of the board), or null outside the board's
 * width. Any height counts: a press in the strip or on the board aims at the column below it.
 */
export function columnAtX(geometry: BoardGeometry, x: number): number | null {
  if (geometry.pitch <= 0 || !Number.isFinite(x) || x < 0 || x > geometry.size) return null;
  const column = Math.floor((x - geometry.offset - geometry.margin / 2) / geometry.pitch);
  return Math.min(GRID_SIZE - 1, Math.max(0, column));
}

/** Horizontal centre of a column's bubbles, in pixels. */
export function columnCenterX(geometry: BoardGeometry, column: number): number {
  return geometry.offset + column * geometry.pitch + geometry.margin + geometry.bubble / 2;
}
