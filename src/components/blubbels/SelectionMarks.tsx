/**
 * @fileoverview The selection as paintEvent drew it: a dotted outline in the cluster's colour
 * around the selected bubbles, and the points the move is worth (n * n) on a dark rounded badge
 * in the middle of the outline. Also the optional score badge from the top left corner.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BUBBLE_COLORS } from '@/constants/blubbels';
import { selectionOutline } from '@/core/blubbels/engine';
import type { Cell, Grid } from '@/types/blubbels.types';
import { BOARD_FONT } from './board-font';
import {
  type BadgeLayout,
  type BoardGeometry,
  dotPattern,
  outlineBounds,
  outlinePath,
  pointsBadge,
  scoreBadge,
} from './board-geometry';

/** QColor(0, 0, 0, 200) behind the points. */
export const POINTS_BACKGROUND_OPACITY = 200 / 255;
/** QColor(255, 255, 255, 160) behind the score. */
const SCORE_BACKGROUND_OPACITY = 160 / 255;

export interface BadgeProps {
  layout: BadgeLayout;
  text: string;
  textColor: string;
  fill: string;
  fillOpacity: number;
  stroke: string;
}

/** A rounded badge with bold board text, as paintEvent drew the points (Plop uses it too). */
export function Badge({ layout, text, textColor, fill, fillOpacity, stroke }: BadgeProps) {
  return (
    <G>
      <Rect
        x={layout.x}
        y={layout.y}
        width={layout.width}
        height={layout.height}
        rx={layout.radius}
        ry={layout.radius}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={1}
      />
      <SvgText
        x={layout.textX}
        y={layout.textY}
        fill={textColor}
        fontSize={layout.fontSize}
        fontWeight="bold"
        fontFamily={BOARD_FONT}
        textAnchor="middle"
      >
        {text}
      </SvgText>
    </G>
  );
}

interface SelectionMarksProps {
  grid: Grid;
  selection: readonly Cell[];
  geometry: BoardGeometry;
}

export function SelectionMarks({ grid, selection, geometry }: SelectionMarksProps) {
  const edges = selectionOutline(grid, [...selection]);
  const bounds = outlineBounds(geometry, edges);
  if (bounds === null) return null;
  const first = selection[0];
  const colors = BUBBLE_COLORS[grid[first.x][first.y].color];
  const pen = dotPattern(geometry);
  const points = String(selection.length * selection.length);
  return (
    <G testID="blubbels-selection">
      <Path
        d={outlinePath(geometry, edges)}
        fill="none"
        stroke={colors.base}
        strokeWidth={pen.width}
        strokeDasharray={pen.dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Badge
        layout={pointsBadge(geometry, bounds, points)}
        text={points}
        textColor={colors.text}
        fill="#000000"
        fillOpacity={POINTS_BACKGROUND_OPACITY}
        stroke={colors.base}
      />
    </G>
  );
}

interface ScoreBadgeProps {
  score: number;
  geometry: BoardGeometry;
}

/** "Score: N" on a translucent white rounded rectangle, half off the top left corner. */
export function ScoreBadge({ score, geometry }: ScoreBadgeProps) {
  return (
    <Badge
      layout={scoreBadge(geometry)}
      text={`Score: ${score}`}
      textColor="#000000"
      fill="#ffffff"
      fillOpacity={SCORE_BACKGROUND_OPACITY}
      stroke="#000000"
    />
  );
}
