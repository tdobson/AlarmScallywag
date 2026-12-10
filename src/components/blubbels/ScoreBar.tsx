/**
 * @fileoverview The line above the board: the score, and either the best score (play) or the
 * points needed to stop the alarm (alarm). Bold monospace like the board's own text.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { BOARD_FONT } from './board-font';

/** Height of the bar; BlubbelsGame leaves this much room above the board. */
export const SCORE_BAR_HEIGHT = 44;

export interface ScoreBarProps {
  score: number;
  /** Shown as "Best: N" (play mode). */
  best?: number;
  /** Shown as "Need: N" (alarm mode). Takes the place of best. */
  need?: number;
  /** A short extra in the middle, such as Plop's "Left: 40". */
  info?: string;
}

function sideLabel({ best, need }: ScoreBarProps): string | null {
  if (need !== undefined) return `Need: ${need}`;
  if (best !== undefined) return `Best: ${best}`;
  return null;
}

/** Memoised: the game re-renders on every animation frame, the score only changes on a pop. */
export const ScoreBar = memo(function ScoreBar(props: ScoreBarProps) {
  const label = sideLabel(props);
  const reached = props.need !== undefined && props.score >= props.need;
  return (
    <View style={styles.bar}>
      <Text style={styles.score} testID="blubbels-score" accessibilityLiveRegion="polite">
        Score: {props.score}
      </Text>
      {props.info !== undefined && (
        <Text style={styles.info} testID="score-bar-info">
          {props.info}
        </Text>
      )}
      {label !== null && (
        <Text style={[styles.side, reached && styles.reached]} testID="blubbels-score-target">
          {label}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    height: SCORE_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  score: {
    color: WAKEDO_COLORS.timeText,
    fontFamily: BOARD_FONT,
    fontSize: 22,
    fontWeight: 'bold',
  },
  side: {
    color: WAKEDO_COLORS.label,
    fontFamily: BOARD_FONT,
    fontSize: 18,
    fontWeight: 'bold',
  },
  info: {
    color: WAKEDO_COLORS.label,
    fontFamily: BOARD_FONT,
    fontSize: 16,
    fontWeight: 'bold',
  },
  reached: { color: WAKEDO_COLORS.accent },
});
