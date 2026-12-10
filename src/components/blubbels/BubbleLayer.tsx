/**
 * @fileoverview The bubbles and the pop effects. Each bubble is a memoised circle with only
 * primitive props, so during an animation only the bubbles that move are re-rendered.
 *
 * Bubbles are drawn where paintEvent drew them: at their cell minus their animation offsets,
 * shrunk by bubbleScale(scaleStep) while they grow in.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { memo } from 'react';
import { Circle, G } from 'react-native-svg';
import { BUBBLE_COLORS } from '@/constants/blubbels';
import { bubbleScale } from '@/core/blubbels/engine';
import type { Grid, PoppedBubble } from '@/types/blubbels.types';
import { bubbleFill } from './BubbleGradients';
import { type BoardGeometry, bubbleCenter } from './board-geometry';

/** How much bigger a popped bubble gets before it is gone. */
const POP_GROWTH = 0.35;

interface BubbleCircleProps {
  fill: string;
  cx: number;
  cy: number;
  r: number;
  opacity?: number;
}

export const BubbleCircle = memo(function BubbleCircle({
  fill,
  cx,
  cy,
  r,
  opacity = 1,
}: BubbleCircleProps) {
  if (!(r > 0)) return null;
  return <Circle cx={cx} cy={cy} r={r} fill={fill} opacity={opacity} />;
});

interface BubbleLayerProps {
  grid: Grid;
  geometry: BoardGeometry;
  gradientPrefix: string;
}

export function BubbleLayer({ grid, geometry, gradientPrefix }: BubbleLayerProps) {
  const radius = geometry.bubble / 2;
  const circles = grid.flatMap((column, x) =>
    column.flatMap((bubble, y) => {
      if (bubble.color === 0) return [];
      const center = bubbleCenter(geometry, x, y, bubble.xOffset, bubble.yOffset);
      return [
        <BubbleCircle
          key={bubble.id}
          fill={bubbleFill(gradientPrefix, bubble.color)}
          cx={center.x}
          cy={center.y}
          r={radius * bubbleScale(bubble.scaleStep)}
        />,
      ];
    }),
  );
  return <G>{circles}</G>;
}

/** Fast at first, gentle at the end. */
function easeOut(progress: number): number {
  const rest = 1 - Math.min(1, Math.max(0, progress));
  return 1 - rest * rest;
}

interface PopLayerProps {
  popped: readonly PoppedBubble[];
  geometry: BoardGeometry;
  gradientPrefix: string;
}

/** The thin ring that flies out of a popped bubble goes this far past the bubble's edge. */
const RING_GROWTH = 0.7;
/** Share of the pop the bubble itself lasts (about 90 of 220 ms); the ring carries the rest. */
const FILL_SHARE = 0.4;

interface PopEffectProps {
  effect: PoppedBubble;
  geometry: BoardGeometry;
  gradientPrefix: string;
}

/**
 * One pop: the bubble swells to about 1.35 times its size and is gone within the first 40% of the
 * pop, staying bright at first, while a ring in its colour flies out and thins away. So it reads
 * as a burst rather than a dimmer.
 */
function PopEffect({ effect, geometry, gradientPrefix }: PopEffectProps) {
  const radius = geometry.bubble / 2;
  const center = bubbleCenter(geometry, effect.x, effect.y);
  const eased = easeOut(effect.progress);
  const left = Math.max(0, 1 - effect.progress);
  const fill = Math.min(1, effect.progress / FILL_SHARE);
  return (
    <G>
      {fill < 1 && (
        <BubbleCircle
          fill={bubbleFill(gradientPrefix, effect.color)}
          cx={center.x}
          cy={center.y}
          r={radius * (1 + POP_GROWTH * easeOut(fill))}
          opacity={1 - fill * fill}
        />
      )}
      <Circle
        cx={center.x}
        cy={center.y}
        r={radius * (1 + RING_GROWTH * eased)}
        fill="none"
        stroke={BUBBLE_COLORS[effect.color].base}
        strokeWidth={Math.max(0.5, radius * 0.18 * left)}
        opacity={left}
      />
    </G>
  );
}

/** Pop effects for the bubbles just removed (new in this port; the original just cleared them). */
export function PopLayer({ popped, geometry, gradientPrefix }: PopLayerProps) {
  if (popped.length === 0) return null;
  return (
    <G>
      {popped.map((effect) => (
        <PopEffect
          key={`pop-${effect.id}`}
          effect={effect}
          geometry={geometry}
          gradientPrefix={gradientPrefix}
        />
      ))}
    </G>
  );
}
