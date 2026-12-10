/**
 * @fileoverview A playable game of Blubbels: score bar, board, Undo and New game, and the
 * game-over message.
 *
 * In 'alarm' mode it behaves like AlarmBlubbels (legacy/maemo/src/modules/alarm_blubbels.cpp):
 * no Undo and no New game, every pop counts as activity (it pauses the alarm), and the end of a
 * game reports the score so the caller can check it against the threshold.
 *
 * Ported from EvilAlarm's src/modules/blubbels.cpp and alarm_blubbels.cpp, Copyright (C) 2007-2011
 * Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { memo, useCallback, useState } from 'react';
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { Button } from 'react-native-paper';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { useBlubbels } from '@/hooks/useBlubbels';
import type { BlubbelsState } from '@/types/blubbels.types';
import { BlubbelsBoard } from './BlubbelsBoard';
import { type BlubbelsMode, GameOverOverlay } from './GameOverOverlay';
import { SCORE_BAR_HEIGHT, ScoreBar } from './ScoreBar';

export type { BlubbelsMode } from './GameOverOverlay';

export interface BlubbelsGameProps {
  mode: BlubbelsMode;
  /** Points a game must reach to stop the alarm (alarm mode). Defaults to the default setting. */
  threshold?: number;
  /** Best score so far (play mode), shown as "Best: N". */
  highScore?: number;
  /** Called on every pop, before onGameOver. The alarm uses it to pause the sound. */
  onActivity?: () => void;
  /** Called when a game ends, with its score. The board waits under the message until it is dismissed. */
  onGameOver?: (score: number) => void;
  /**
   * Called when the game-over message is dismissed (its button), with the final score, before a
   * new game starts. The alarm uses it to close a passed alarm or acknowledge a failed game.
   */
  onGameOverContinue?: (score: number) => void;
  /** Seed for the bubble colours (tests, previews). Defaults to the clock. */
  seed?: number;
  /** Set false to switch every animation off. Default true. */
  animate?: boolean;
  /** Start from this board instead of a new game (tests and previews). */
  initialState?: BlubbelsState;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Paper buttons wrap their label in their own Text. */
const LABELS = { undo: 'Undo', newGame: 'New game' } as const;

/** Height of the button row below the board, so the board can take the rest. */
export const BUTTON_ROW_HEIGHT = 60;

interface Area {
  width: number;
  height: number;
}

/** The largest square board that fits next to the score bar and, in play mode, the buttons. */
export function boardSide(area: Area | null, withButtons: boolean): number {
  if (area === null) return 0;
  const chrome = SCORE_BAR_HEIGHT + (withButtons ? BUTTON_ROW_HEIGHT : 0);
  return Math.max(0, Math.floor(Math.min(area.width, area.height - chrome)));
}

function useArea(): [Area | null, (event: LayoutChangeEvent) => void] {
  const [area, setArea] = useState<Area | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea((previous) =>
      previous !== null && previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  }, []);
  return [area, onLayout];
}

interface GameButtonsProps {
  canUndo: boolean;
  onUndo: () => void;
  onNewGame: () => void;
}

/** Memoised so the Paper buttons are not re-rendered on every animation frame. */
const GameButtons = memo(function GameButtons({ canUndo, onUndo, onNewGame }: GameButtonsProps) {
  return (
    <View style={styles.buttons}>
      <Button
        mode="outlined"
        icon="undo"
        onPress={onUndo}
        disabled={!canUndo}
        testID="blubbels-undo"
        style={styles.button}
      >
        {LABELS.undo}
      </Button>
      <Button
        mode="contained-tonal"
        icon="refresh"
        onPress={onNewGame}
        testID="blubbels-new-game"
        style={styles.button}
      >
        {LABELS.newGame}
      </Button>
    </View>
  );
});

export function BlubbelsGame({
  mode,
  threshold = DEFAULT_SETTINGS.blubbelsThreshold,
  highScore,
  onActivity,
  onGameOver,
  onGameOverContinue,
  seed,
  animate,
  initialState,
  style,
  testID = 'blubbels-game',
}: BlubbelsGameProps) {
  // The best score before the game that just ended, so "New best" survives the caller saving it.
  const [bestBefore, setBestBefore] = useState<number | undefined>(highScore);
  const game = useBlubbels({
    seed,
    animate,
    initialState,
    onMove: () => onActivity?.(),
    onGameOver: (score) => {
      setBestBefore(highScore);
      onGameOver?.(score);
    },
  });
  const isAlarm = mode === 'alarm';
  const best = highScore === undefined ? undefined : Math.max(highScore, game.score);
  const [area, onLayout] = useArea();
  const side = boardSide(area, !isAlarm);
  const columnStyle = side > 0 ? { width: side } : styles.columnUnmeasured;
  const squareStyle = { width: side, height: side };
  const over = game.over;
  // onGameOver has already fired; the message waits until the last pop and fall have landed.
  const showOver = over !== null && !game.animating;
  const onContinue = () => {
    if (over !== null) {
      onGameOverContinue?.(over.score);
    }
    game.restart();
  };

  return (
    <View style={[styles.root, style]} onLayout={onLayout} testID={testID}>
      <View style={columnStyle}>
        <ScoreBar
          score={game.score}
          best={isAlarm ? undefined : best}
          need={isAlarm ? threshold : undefined}
        />
        <View style={squareStyle}>
          {side > 0 && (
            <BlubbelsBoard
              state={game.state}
              selection={game.selection}
              size={side}
              disabled={game.over !== null}
              onCellPress={game.tapCell}
              onCellClick={game.clickCell}
              onCellHover={game.hoverCell}
            />
          )}
          {showOver && (
            <GameOverOverlay
              mode={mode}
              score={over.score}
              threshold={threshold}
              highScore={bestBefore}
              onContinue={onContinue}
            />
          )}
        </View>
        {!isAlarm && (
          <GameButtons canUndo={game.canUndo} onUndo={game.undo} onNewGame={game.restart} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  columnUnmeasured: { alignSelf: 'stretch' },
  buttons: {
    height: BUTTON_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  button: { minWidth: 128 },
});
