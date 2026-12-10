/**
 * @fileoverview The Blubbels board (GameWidget::paintEvent): a black square with glossy bubbles,
 * the dotted selection and its points, and optionally the score in the top left corner. It only
 * draws and reports input; the game itself lives in useBlubbels.
 *
 * The board is as big as `size`, or else the largest square that fits the space it is given.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp, Copyright (C) 2007-2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useCallback, useId, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import type { BlubbelsState, Cell } from '@/types/blubbels.types';
import { BoardSurface } from './BoardSurface';
import { BubbleGradients } from './BubbleGradients';
import { BubbleLayer, PopLayer } from './BubbleLayer';
import { boardGeometry, selectionBadge } from './board-geometry';
import { ScoreBadge, SelectionMarks } from './SelectionMarks';

export interface BlubbelsBoardProps {
  state: BlubbelsState;
  /** The selected cluster from useBlubbels, or []. */
  selection: readonly Cell[];
  /** Side of the board in pixels. When left out the board fills the largest square that fits. */
  size?: number;
  /** Draw the original's "Score: N" badge in the top left corner. */
  showScore?: boolean;
  /** Ignore input (for example while the game-over message is up). */
  disabled?: boolean;
  /** Touch or pen tap: a cell, or null off the bubbles. */
  onCellPress?: (cell: Cell | null) => void;
  /** Mouse click: a cell, or null off the bubbles. */
  onCellClick?: (cell: Cell | null) => void;
  /** Mouse hover with no button held: a cell, or null off the bubbles. */
  onCellHover?: (cell: Cell | null) => void;
  style?: StyleProp<ViewStyle>;
  /** Defaults to 'blubbels-board'. The input surface gets the same id plus '-surface'. */
  testID?: string;
}

function accessibilityText(score: number, selected: number): string {
  const base = `Blubbels board, score ${score}`;
  return selected >= 2
    ? `${base}, ${selected} bubbles selected for ${selected * selected} points`
    : base;
}

/** A gradient id prefix that is safe inside url(#...) on every platform. */
function useGradientPrefix(): string {
  const id = useId();
  return `blubbels${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function BlubbelsBoard({
  state,
  selection,
  size,
  showScore = false,
  disabled = false,
  onCellPress,
  onCellClick,
  onCellHover,
  style,
  testID = 'blubbels-board',
}: BlubbelsBoardProps) {
  const [measured, setMeasured] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setMeasured(Math.min(width, height));
  }, []);
  const geometry = useMemo(() => boardGeometry(size ?? measured), [size, measured]);
  const gradientPrefix = useGradientPrefix();
  const sizeStyle = size === undefined ? styles.fill : { width: size, height: size };
  const squareStyle = { width: geometry.size, height: geometry.size };
  const badgeLayout = selectionBadge(geometry, state.grid, selection);
  const badge = badgeLayout === null ? null : { layout: badgeLayout, cell: selection[0] };

  return (
    <View
      style={[styles.root, sizeStyle, style]}
      onLayout={size === undefined ? onLayout : undefined}
      testID={testID}
      accessible
      accessibilityLabel={accessibilityText(state.score, selection.length)}
    >
      {geometry.bubble > 0 && (
        <View style={[styles.square, squareStyle]}>
          <Svg width={geometry.size} height={geometry.size} style={styles.svg} pointerEvents="none">
            <BubbleGradients prefix={gradientPrefix} />
            <Rect x={0} y={0} width={geometry.size} height={geometry.size} fill="#000000" />
            <PopLayer popped={state.popped} geometry={geometry} gradientPrefix={gradientPrefix} />
            <BubbleLayer grid={state.grid} geometry={geometry} gradientPrefix={gradientPrefix} />
            <SelectionMarks grid={state.grid} selection={selection} geometry={geometry} />
            {showScore && <ScoreBadge score={state.score} geometry={geometry} />}
          </Svg>
          <BoardSurface
            geometry={geometry}
            grid={state.grid}
            badge={badge}
            disabled={disabled}
            clickable={!disabled && selection.length >= 2}
            onCellPress={onCellPress}
            onCellClick={onCellClick}
            onCellHover={onCellHover}
            testID={`${testID}-surface`}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, alignSelf: 'stretch' },
  square: { overflow: 'hidden', backgroundColor: '#000000' },
  svg: { overflow: 'hidden' },
});
