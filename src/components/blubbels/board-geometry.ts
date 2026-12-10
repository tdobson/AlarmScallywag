/**
 * @fileoverview Pixel geometry of the Blubbels board, ported from GameWidget::resizeEvent,
 * paintEvent and getGridPos in legacy/maemo/src/modules/blubbels.cpp. Pure functions, no React.
 *
 * The board is a square of `size` pixels. The original kept everything in whole pixels
 * (int maths), so sizes are floored the same way here and the grid lands where it used to.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { GRID_SIZE } from '@/constants/blubbels';
import { type EdgeSegment, selectionOutline } from '@/core/blubbels/engine';
import type { Cell, Grid } from '@/types/blubbels.types';

export interface BoardGeometry {
  /** Side of the square board in whole pixels. */
  size: number;
  /** Gap between bubbles and around the grid: floor(size / 70). */
  margin: number;
  /** Diameter of a full-size bubble. */
  bubble: number;
  /** bubble + margin: the distance from one cell to the next. */
  pitch: number;
  /** Left and top of the grid inside the board (xoff and yoff), so the grid is centred. */
  offset: number;
  /** Size of the original 400 px board's text and badges relative to this one (bubble / 30). */
  textScale: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Bubble diameter on the N900 board (about 400 px square), which the badge sizes were made for. */
const ORIGINAL_BUBBLE = 30;

/** resizeEvent(): margin, bubble size and the centring offset for a square board. */
export function boardGeometry(side: number): BoardGeometry {
  const size = Math.max(0, Math.floor(side));
  const margin = Math.floor(size / 70);
  const bubble = Math.max(0, Math.floor((size - margin * (GRID_SIZE + 1)) / GRID_SIZE));
  const offset = Math.max(
    0,
    Math.floor((size - margin * (GRID_SIZE + 1) - bubble * GRID_SIZE) / 2),
  );
  return {
    size,
    margin,
    bubble,
    pitch: bubble + margin,
    offset,
    textScale: bubble / ORIGINAL_BUBBLE,
  };
}

/** C++ integer division (truncates towards zero), without JavaScript's -0. */
function intDiv(numerator: number, denominator: number): number {
  const quotient = Math.trunc(numerator / denominator);
  return quotient === 0 ? 0 : quotient;
}

/**
 * getGridPos(): the cell under a point in board pixels, or null. Like the original it works in
 * whole pixels with truncating division, and when a grid is given an empty cell counts as no cell.
 */
export function cellAtPoint(
  geometry: BoardGeometry,
  px: number,
  py: number,
  grid?: Grid,
): Cell | null {
  if (geometry.pitch <= 0 || !Number.isFinite(px) || !Number.isFinite(py)) return null;
  const x = Math.floor(px) - geometry.offset;
  const y = Math.floor(py) - geometry.offset;
  if (x < 0 || y < 0) return null;
  const half = Math.floor(geometry.margin / 2);
  const column = intDiv(x - half, geometry.pitch);
  const row = intDiv(y - half, geometry.pitch);
  if (column >= GRID_SIZE || row >= GRID_SIZE) return null;
  if (grid !== undefined && grid[column][row].color === 0) return null;
  return { x: column, y: row };
}

/**
 * Centre of the bubble drawn for cell (x, y) displaced by its animation offsets, as paintEvent
 * placed it: (x - xoffset) * (bubblesize + margin) + margin, plus half a bubble.
 */
export function bubbleCenter(
  geometry: BoardGeometry,
  x: number,
  y: number,
  xOffset = 0,
  yOffset = 0,
): Point {
  const half = geometry.bubble / 2;
  return {
    x: geometry.offset + (x - xOffset) * geometry.pitch + geometry.margin + half,
    y: geometry.offset + (y - yOffset) * geometry.pitch + geometry.margin + half,
  };
}

/** A cell-edge coordinate (0..GRID_SIZE) in board pixels: halfway through the margin. */
export function edgeToPixel(geometry: BoardGeometry, edge: number): number {
  return geometry.offset + edge * geometry.pitch + geometry.margin / 2;
}

function isHorizontal(segment: EdgeSegment): boolean {
  return segment.y1 === segment.y2;
}

/** Sort key and join test for segments that lie on one line. */
function lineKey(segment: EdgeSegment): string {
  return isHorizontal(segment) ? `h${segment.y1}` : `v${segment.x1}`;
}

function start(segment: EdgeSegment): number {
  return isHorizontal(segment) ? segment.x1 : segment.y1;
}

function end(segment: EdgeSegment): number {
  return isHorizontal(segment) ? segment.x2 : segment.y2;
}

function extend(segment: EdgeSegment, to: number): EdgeSegment {
  return isHorizontal(segment) ? { ...segment, x2: to } : { ...segment, y2: to };
}

/**
 * Joins touching segments that lie on the same line, so a dotted line runs on without a
 * restart at every cell and the dots stay evenly spaced. The set of points covered is unchanged.
 */
export function mergeEdges(edges: readonly EdgeSegment[]): EdgeSegment[] {
  const sorted = [...edges].sort(
    (a, b) => lineKey(a).localeCompare(lineKey(b)) || start(a) - start(b),
  );
  const merged: EdgeSegment[] = [];
  for (const segment of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && lineKey(last) === lineKey(segment) && end(last) >= start(segment)) {
      merged[merged.length - 1] = extend(last, Math.max(end(last), end(segment)));
    } else {
      merged.push(segment);
    }
  }
  return merged;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** SVG path data for the selection outline: one move and line per merged edge. */
export function outlinePath(geometry: BoardGeometry, edges: readonly EdgeSegment[]): string {
  return mergeEdges(edges)
    .map((segment) => {
      const x1 = round2(edgeToPixel(geometry, segment.x1));
      const y1 = round2(edgeToPixel(geometry, segment.y1));
      const x2 = round2(edgeToPixel(geometry, segment.x2));
      const y2 = round2(edgeToPixel(geometry, segment.y2));
      return `M${x1} ${y1}L${x2} ${y2}`;
    })
    .join('');
}

/** The pixel bounding box of the outline (path.boundingRect() in paintEvent), or null. */
export function outlineBounds(
  geometry: BoardGeometry,
  edges: readonly EdgeSegment[],
): Bounds | null {
  if (edges.length === 0) return null;
  const xs = edges.flatMap((segment) => [segment.x1, segment.x2]);
  const ys = edges.flatMap((segment) => [segment.y1, segment.y2]);
  return {
    minX: edgeToPixel(geometry, Math.min(...xs)),
    minY: edgeToPixel(geometry, Math.min(...ys)),
    maxX: edgeToPixel(geometry, Math.max(...xs)),
    maxY: edgeToPixel(geometry, Math.max(...ys)),
  };
}

export interface DotPattern {
  width: number;
  /** strokeDasharray: a tiny dash that round caps turn into a dot, then the gap. */
  dashArray: string;
}

/** Room between dot centres, in stroke widths. Qt's DotLine with round caps looked about like this. */
const DOT_SPACING = 3;

/**
 * The dotted pen: QPen(color, margin / 3, Qt::DotLine, Qt::RoundCap). The spacing is stretched
 * slightly so a whole number of dots fits one cell edge, which puts a dot on every corner.
 */
export function dotPattern(geometry: BoardGeometry): DotPattern {
  const width = Math.max(1, geometry.margin / 3);
  const period = Math.max(
    width * 2,
    geometry.pitch / Math.max(1, Math.round(geometry.pitch / (width * DOT_SPACING))),
  );
  const dash = Math.min(0.01, width / 10);
  return { width, dashArray: `${round2(dash)} ${round2(period - dash)}` };
}

export interface BadgeLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  fontSize: number;
  /** Where the text's centre goes (text-anchor middle). */
  textX: number;
  /** The text baseline. */
  textY: number;
}

/** Bold Courier digits sit about this far (in font sizes) below the middle of the line. */
const BASELINE_DROP = 0.35;

/**
 * The points badge from paintEvent: 15 px per character plus 6, 26 px high, radius 4, 20 px
 * bold text, centred on the outline's bounding box. Scaled with the board.
 */
export function pointsBadge(geometry: BoardGeometry, bounds: Bounds, text: string): BadgeLayout {
  const s = geometry.textScale;
  const width = (text.length * 15 + 6) * s;
  const height = 26 * s;
  const fontSize = 20 * s;
  const centerX = Math.round((bounds.minX + bounds.maxX) / 2);
  const centerY = Math.round((bounds.minY + bounds.maxY) / 2);
  return {
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
    radius: 4 * s,
    fontSize,
    textX: centerX,
    textY: centerY + fontSize * BASELINE_DROP,
  };
}

/** The points badge of a selection (what SelectionMarks draws), or null when nothing is selected. */
export function selectionBadge(
  geometry: BoardGeometry,
  grid: Grid,
  selection: readonly Cell[],
): BadgeLayout | null {
  const bounds = outlineBounds(geometry, selectionOutline(grid, [...selection]));
  if (bounds === null) return null;
  return pointsBadge(geometry, bounds, String(selection.length * selection.length));
}

/** True when the point (board pixels) is on the badge, border included. */
export function badgeContains(layout: BadgeLayout, px: number, py: number): boolean {
  return (
    px >= layout.x &&
    px <= layout.x + layout.width &&
    py >= layout.y &&
    py <= layout.y + layout.height
  );
}

/**
 * The score badge in the top left corner: QRect(-5, -12, 150, 37), radius 5, text centred
 * horizontally and sitting on the bottom edge. Scaled with the board.
 */
export function scoreBadge(geometry: BoardGeometry): BadgeLayout {
  const s = geometry.textScale;
  const fontSize = 20 * s;
  const x = -5 * s;
  const y = -12 * s;
  const width = 150 * s;
  const height = 37 * s;
  return {
    x,
    y,
    width,
    height,
    radius: 5 * s,
    fontSize,
    textX: x + width / 2,
    textY: y + height - fontSize * 0.25,
  };
}
