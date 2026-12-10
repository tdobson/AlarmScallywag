/**
 * @fileoverview The one transparent touch and pointer surface laid over the board. It turns
 * positions into cells exactly like getGridPos() and tells touch from mouse:
 *
 * - Taps and clicks come through the responder system, which works for touch on Android and for
 *   touch and mouse on the web (react-native-web).
 * - On the web, pointer events add the pointer type and mouse hover. Android does not send
 *   pointer events by default, so there every press counts as a touch, which is what it is.
 *
 * Like mouseMoveEvent(), moves with a button held do not change the selection.
 *
 * New in this port: a touch on the points badge counts as a touch on the selection, even where
 * the badge covers a bubble outside it (L shapes), because the badge is what people tap to confirm.
 * A mouse cannot reach it that way (hovering there selects the bubble under it), so clicks stay strict.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useLayoutEffect, useRef } from 'react';
import {
  type GestureResponderEvent,
  Platform,
  type PointerEvent,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import type { Cell, Grid } from '@/types/blubbels.types';
import { type BadgeLayout, type BoardGeometry, badgeContains, cellAtPoint } from './board-geometry';

export interface BoardSurfaceProps {
  geometry: BoardGeometry;
  grid: Grid;
  /** The selection's points badge and a cell of the selection: a touch on the badge presses it. */
  badge?: { layout: BadgeLayout; cell: Cell } | null;
  /** Ignore all input (game over). */
  disabled?: boolean;
  /** Show the hand cursor (web) because a click would pop something. */
  clickable?: boolean;
  /** Touch or pen tap on a cell, or null for a tap off the bubbles. */
  onCellPress?: (cell: Cell | null) => void;
  /** Mouse click on a cell, or null. */
  onCellClick?: (cell: Cell | null) => void;
  /** Mouse over a cell with no button held, or null when over no bubble. */
  onCellHover?: (cell: Cell | null) => void;
  testID?: string;
}

/** CSS that react-native-web understands but React Native's types do not list. */
interface WebViewStyle extends ViewStyle {
  touchAction?: 'none' | 'manipulation' | 'auto';
  userSelect?: 'none' | 'auto';
}

/** Web only: no double-tap zoom, page scrolling or text selection when playing on the board. */
const WEB_GAME_INPUT: WebViewStyle = { touchAction: 'none', userSelect: 'none' };
const PLATFORM_STYLE: ViewStyle = Platform.OS === 'web' ? WEB_GAME_INPUT : {};

export function BoardSurface(props: BoardSurfaceProps) {
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const pointerType = useRef('touch');

  const locate = (x: number, y: number): Cell | null =>
    cellAtPoint(latest.current.geometry, x, y, latest.current.grid);

  const onPointerDown = (event: PointerEvent) => {
    pointerType.current = event.nativeEvent.pointerType;
  };

  const onPointerMove = (event: PointerEvent) => {
    const { pointerType: type, buttons, offsetX, offsetY } = event.nativeEvent;
    if (type !== 'mouse' || buttons !== 0 || latest.current.disabled) return;
    pointerType.current = type;
    latest.current.onCellHover?.(locate(offsetX, offsetY));
  };

  const onResponderRelease = (event: GestureResponderEvent) => {
    const current = latest.current;
    if (current.disabled) return;
    const { locationX, locationY } = event.nativeEvent;
    if (pointerType.current === 'mouse') {
      current.onCellClick?.(locate(locationX, locationY));
      return;
    }
    const badge = current.badge;
    const onBadge = badge != null && badgeContains(badge.layout, locationX, locationY);
    current.onCellPress?.(onBadge ? badge.cell : locate(locationX, locationY));
  };

  const cursorStyle: ViewStyle = { cursor: props.clickable ? 'pointer' : 'auto' };
  return (
    <View
      style={[StyleSheet.absoluteFill, PLATFORM_STYLE, cursorStyle]}
      // An empty view with no background may be flattened away on Android, and then no touch
      // would ever reach it. Keep it a real view.
      collapsable={false}
      onStartShouldSetResponder={() => !latest.current.disabled}
      onResponderTerminationRequest={() => false}
      onResponderRelease={onResponderRelease}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      testID={props.testID}
    />
  );
}
