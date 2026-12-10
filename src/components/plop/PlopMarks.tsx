/**
 * @fileoverview What the Plop board draws on top of the bubbles: the preview of a drop (a faint
 * bubble where it would land, a dotted outline round the group it would join, and a badge with
 * the points or how many of the four it has) and the hint rings on column tops that match the
 * waiting bubble.
 */
import { Circle, G, Path, Rect } from 'react-native-svg';
import { bubbleFill } from '@/components/blubbels/BubbleGradients';
import { BubbleCircle } from '@/components/blubbels/BubbleLayer';
import {
  type BoardGeometry,
  bubbleCenter,
  dotPattern,
  edgeToPixel,
  outlinePath,
  pointsBadge,
} from '@/components/blubbels/board-geometry';
import { Badge, POINTS_BACKGROUND_OPACITY } from '@/components/blubbels/SelectionMarks';
import { BUBBLE_COLORS, GRID_SIZE } from '@/constants/blubbels';
import { PLOP_POP_SIZE } from '@/constants/plop';
import { selectionOutline } from '@/core/blubbels/engine';
import { emptyBubble } from '@/core/blubbels/grid';
import type { Grid } from '@/types/blubbels.types';
import type { DropPreview, PlopColor } from '@/types/plop.types';

/** The faint bubble where a drop would land. */
const GHOST_OPACITY = 0.5;
const HINT_OPACITY = 0.4;
const AIM_OPACITY = 0.07;

/** "+49" when the drop pops something, else "3/4": how much of a group of four it makes. */
export function previewLabel(preview: DropPreview): string {
  return preview.points > 0 ? `+${preview.points}` : `${preview.joined.length}/${PLOP_POP_SIZE}`;
}

function withGhost(grid: Grid, preview: DropPreview, color: PlopColor): Grid {
  const next = grid.slice();
  next[preview.column] = grid[preview.column].slice();
  next[preview.column][preview.row] = { ...emptyBubble(), color };
  return next;
}

interface DropMarksProps {
  grid: Grid;
  preview: DropPreview;
  color: PlopColor;
  geometry: BoardGeometry;
  gradientPrefix: string;
}

/** The preview of a drop: ghost bubble, outline of the group it joins, and the badge above it. */
export function DropMarks({ grid, preview, color, geometry, gradientPrefix }: DropMarksProps) {
  const colors = BUBBLE_COLORS[color];
  const center = bubbleCenter(geometry, preview.column, preview.row);
  const edges = selectionOutline(withGhost(grid, preview, color), preview.joined);
  const pen = dotPattern(geometry);
  const text = previewLabel(preview);
  // The badge sits one cell above the ghost (or on it in the top row), inside the board.
  const above = preview.row > 0 ? preview.row - 1 : preview.row;
  const badge = pointsBadge(
    geometry,
    {
      minX: edgeToPixel(geometry, preview.column),
      maxX: edgeToPixel(geometry, preview.column + 1),
      minY: edgeToPixel(geometry, above),
      maxY: edgeToPixel(geometry, above + 1),
    },
    text,
  );
  const shift = Math.min(Math.max(0, -badge.x), Math.max(0, geometry.size - badge.width) - badge.x);
  const layout = { ...badge, x: badge.x + shift, textX: badge.textX + shift };
  return (
    <G testID="plop-preview">
      <BubbleCircle
        fill={bubbleFill(gradientPrefix, color)}
        cx={center.x}
        cy={center.y}
        r={geometry.bubble / 2}
        opacity={GHOST_OPACITY}
      />
      {edges.length > 0 && (
        <Path
          d={outlinePath(geometry, edges)}
          fill="none"
          stroke={colors.base}
          strokeWidth={pen.width}
          strokeDasharray={pen.dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <Badge
        layout={layout}
        text={text}
        textColor={preview.points > 0 ? '#ffffff' : colors.text}
        fill="#000000"
        fillOpacity={POINTS_BACKGROUND_OPACITY}
        stroke={colors.base}
      />
    </G>
  );
}

interface AimColumnProps {
  column: number;
  geometry: BoardGeometry;
}

/** A faint band down the column being aimed at. */
export function AimColumn({ column, geometry }: AimColumnProps) {
  return (
    <Rect
      x={edgeToPixel(geometry, column)}
      y={0}
      width={geometry.pitch}
      height={geometry.size}
      fill="#ffffff"
      opacity={AIM_OPACITY}
    />
  );
}

interface MatchingRingsProps {
  grid: Grid;
  columns: readonly number[];
  geometry: BoardGeometry;
}

/** A faint white ring round each column top that has the waiting bubble's colour. */
export function MatchingRings({ grid, columns, geometry }: MatchingRingsProps) {
  const rings = columns.flatMap((column) => {
    const top = grid[column].findIndex((bubble) => bubble.color !== 0);
    if (top < 0 || top >= GRID_SIZE) return [];
    const center = bubbleCenter(geometry, column, top);
    return [
      <Circle
        key={column}
        cx={center.x}
        cy={center.y}
        r={geometry.bubble / 2 + geometry.margin / 2}
        fill="none"
        stroke="#ffffff"
        strokeWidth={Math.max(1, geometry.margin * 0.6)}
        opacity={HINT_OPACITY}
      />,
    ];
  });
  return <G testID="plop-hints">{rings}</G>;
}
