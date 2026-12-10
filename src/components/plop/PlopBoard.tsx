/**
 * @fileoverview The Plop board: a strip on top where the waiting bubble hangs over the column
 * being aimed at, and below it the Blubbels board with the bubbles, pop effects, the drop preview
 * and the hint rings. One transparent surface over both takes the input.
 */
import { useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { BubbleGradients, bubbleFill } from '@/components/blubbels/BubbleGradients';
import { BubbleCircle, BubbleLayer, PopLayer } from '@/components/blubbels/BubbleLayer';
import { GRID_SIZE } from '@/constants/blubbels';
import { waitingColor } from '@/core/plop/engine';
import type { DropPreview, PlopState } from '@/types/plop.types';
import { AimColumn, DropMarks, MatchingRings } from './PlopMarks';
import { PlopSurface } from './PlopSurface';
import { columnCenterX, plopGeometry } from './plop-geometry';

export interface PlopBoardProps {
  state: PlopState;
  /** Width of the board in pixels; the strip adds a little height on top. */
  side: number;
  aim: number | null;
  preview: DropPreview | null;
  /** Columns to ring as hints (their top matches the waiting bubble). */
  matching: readonly number[];
  /** Draw the hint rings. Off while bubbles move, so they never ring the wrong spot. */
  showHints?: boolean;
  /** Ignore input (game over). */
  disabled?: boolean;
  onAim: (column: number | null) => void;
  onRelease: (column: number | null) => void;
  testID?: string;
}

const STRIP_BACKGROUND = '#0b0b0b';

function useGradientPrefix(): string {
  return `plop${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function accessibilityText(state: PlopState): string {
  return `Plop board, score ${state.score}, ${state.queue.length} bubbles left`;
}

export function PlopBoard({
  state,
  side,
  aim,
  preview,
  matching,
  showHints = true,
  disabled = false,
  onAim,
  onRelease,
  testID = 'plop-board',
}: PlopBoardProps) {
  const geometry = useMemo(() => plopGeometry(side), [side]);
  const prefix = useGradientPrefix();
  const stripPrefix = `${prefix}s`;
  const { board, strip } = geometry;
  const waiting = waitingColor(state);
  const hangX = columnCenterX(board, aim ?? Math.floor(GRID_SIZE / 2));
  if (board.bubble <= 0) return <View style={{ width: side, height: side }} testID={testID} />;
  return (
    <View
      style={{ width: geometry.width, height: geometry.height }}
      testID={testID}
      accessible
      accessibilityLabel={accessibilityText(state)}
    >
      <Svg width={geometry.width} height={strip} pointerEvents="none">
        <BubbleGradients prefix={stripPrefix} />
        <Rect x={0} y={0} width={geometry.width} height={strip} fill={STRIP_BACKGROUND} />
        {waiting !== null && !disabled && (
          <BubbleCircle
            fill={bubbleFill(stripPrefix, waiting)}
            cx={hangX}
            cy={strip / 2}
            r={board.bubble / 2}
          />
        )}
      </Svg>
      <View style={[styles.board, { width: board.size, height: board.size }]}>
        <Svg width={board.size} height={board.size} pointerEvents="none">
          <BubbleGradients prefix={prefix} />
          <Rect x={0} y={0} width={board.size} height={board.size} fill="#000000" />
          {aim !== null && !disabled && <AimColumn column={aim} geometry={board} />}
          <PopLayer popped={state.popped} geometry={board} gradientPrefix={prefix} />
          <BubbleLayer grid={state.grid} geometry={board} gradientPrefix={prefix} />
          {showHints && !disabled && (
            <MatchingRings grid={state.grid} columns={matching} geometry={board} />
          )}
          {preview !== null && waiting !== null && !disabled && (
            <DropMarks
              grid={state.grid}
              preview={preview}
              color={waiting}
              geometry={board}
              gradientPrefix={prefix}
            />
          )}
        </Svg>
      </View>
      <PlopSurface
        geometry={geometry}
        disabled={disabled}
        onAim={onAim}
        onRelease={onRelease}
        testID={`${testID}-surface`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  board: { overflow: 'hidden', backgroundColor: '#000000' },
});
