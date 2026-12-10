/**
 * @fileoverview The message at the end of a game, laid over the frozen board. In alarm mode it
 * says what AlarmBlubbels::checkScore() said in its message box: congratulations when the score
 * is enough, otherwise how many points are needed. The button starts a new game.
 *
 * Ported from EvilAlarm's src/modules/alarm_blubbels.cpp, Copyright (C) 2010-2011 Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';

export type BlubbelsMode = 'play' | 'alarm';

export interface GameOverOverlayProps {
  mode: BlubbelsMode;
  score: number;
  /** Points needed to stop the alarm (alarm mode). */
  threshold: number;
  /** The best score before this game (play mode), if known. */
  highScore?: number;
  onContinue: () => void;
}

/** The line under the score, or null when there is nothing to add. */
export function gameOverMessage(
  mode: BlubbelsMode,
  score: number,
  threshold: number,
  highScore?: number,
): string | null {
  if (mode === 'alarm') {
    return score >= threshold
      ? 'Congratulations!'
      : `You need ${threshold} to turn off the alarm, try again!`;
  }
  if (highScore !== undefined && score > highScore) return 'New best score!';
  return null;
}

export function GameOverOverlay({
  mode,
  score,
  threshold,
  highScore,
  onContinue,
}: GameOverOverlayProps) {
  const message = gameOverMessage(mode, score, threshold, highScore);
  const passed = mode === 'alarm' && score >= threshold;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.backdrop]}
      testID="blubbels-game-over"
      accessibilityViewIsModal
    >
      <View style={styles.card}>
        <Text variant="headlineMedium" style={styles.title} accessibilityRole="header">
          Game over
        </Text>
        <Text variant="titleLarge" style={styles.score}>
          Your score: {score}
        </Text>
        {message !== null && (
          <Text
            variant="bodyLarge"
            style={[styles.message, passed && styles.passed]}
            testID="blubbels-game-over-message"
          >
            {message}
          </Text>
        )}
        <Button
          mode="contained"
          onPress={onContinue}
          style={styles.button}
          testID="blubbels-game-over-continue"
        >
          {mode === 'alarm' ? 'OK' : 'New game'}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    padding: 24,
  },
  card: {
    alignItems: 'center',
    maxWidth: 360,
    paddingHorizontal: 28,
    paddingVertical: 24,
    borderRadius: 16,
    backgroundColor: WAKEDO_COLORS.surface,
    borderWidth: 1,
    borderColor: WAKEDO_COLORS.surfaceTop,
  },
  title: { color: WAKEDO_COLORS.timeText, fontWeight: 'bold' },
  score: { color: WAKEDO_COLORS.alarmText, marginTop: 8 },
  message: { color: WAKEDO_COLORS.label, marginTop: 12, textAlign: 'center' },
  passed: { color: WAKEDO_COLORS.accent },
  button: { marginTop: 20, minWidth: 140 },
});
