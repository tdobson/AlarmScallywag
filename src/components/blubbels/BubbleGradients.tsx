/**
 * @fileoverview The glossy bubble look: one radial gradient per colour, defined once per board.
 * resizeEvent() in blubbels.cpp painted each bubble with QRadialGradient centred at 0.3 / 0.3 of
 * the bubble, radius 0.8 of its size: white at 0, the colour at 0.4, color.darker(700) at 1.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { memo } from 'react';
import { Defs, RadialGradient, Stop } from 'react-native-svg';
import { BUBBLE_COLORS, NUM_COLORS } from '@/constants/blubbels';
import type { BubbleColor } from '@/types/blubbels.types';

const COLORS = Array.from({ length: NUM_COLORS }, (_, i) => i + 1);

/** The element id of a colour's gradient. `prefix` keeps ids unique when two boards share a page. */
export function bubbleGradientId(prefix: string, color: BubbleColor | number): string {
  return `${prefix}-bubble-${color}`;
}

/** The fill that paints a bubble of this colour. */
export function bubbleFill(prefix: string, color: BubbleColor | number): string {
  return `url(#${bubbleGradientId(prefix, color)})`;
}

interface BubbleGradientsProps {
  prefix: string;
}

export const BubbleGradients = memo(function BubbleGradients({ prefix }: BubbleGradientsProps) {
  return (
    <Defs>
      {COLORS.map((color) => (
        <RadialGradient
          key={color}
          id={bubbleGradientId(prefix, color)}
          cx="0.3"
          cy="0.3"
          fx="0.3"
          fy="0.3"
          r="0.8"
          gradientUnits="objectBoundingBox"
        >
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.4" stopColor={BUBBLE_COLORS[color].base} />
          <Stop offset="1" stopColor={BUBBLE_COLORS[color].dark} />
        </RadialGradient>
      ))}
    </Defs>
  );
});
