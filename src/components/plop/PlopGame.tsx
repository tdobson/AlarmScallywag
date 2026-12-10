/**
 * @fileoverview A playable game of Plop: score bar (with the bubbles left), the board, New game
 * (play mode) and the game-over message. It mirrors BlubbelsGame so the alarm can use either:
 * in 'alarm' mode every drop counts as activity and the end of a game reports the score.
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
import { BUTTON_ROW_HEIGHT } from '@/components/blubbels/BlubbelsGame';
import { type BlubbelsMode, GameOverOverlay } from '@/components/blubbels/GameOverOverlay';
import { SCORE_BAR_HEIGHT, ScoreBar } from '@/components/blubbels/ScoreBar';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { usePlop } from '@/hooks/usePlop';
import type { PlopState } from '@/types/plop.types';
import { PlopBoard } from './PlopBoard';
import { PLOP_HEIGHT_PER_SIDE, plopGeometry } from './plop-geometry';

export interface PlopGameProps {
  mode: BlubbelsMode;
  /** Points a game must reach to stop the alarm (alarm mode). */
  threshold?: number;
  /** Best score so far (play mode), shown as "Best: N". */
  highScore?: number;
  /** Called on every drop, before onGameOver. The alarm uses it to pause the sound. */
  onActivity?: () => void;
  /** Called when a game ends, with its score. */
  onGameOver?: (score: number) => void;
  /** Called when the game-over message is dismissed, with the final score, before a new game. */
  onGameOverContinue?: (score: number) => void;
  seed?: number;
  animate?: boolean;
  initialState?: PlopState;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface Area {
  width: number;
  height: number;
}

/** The widest board whose strip and board fit next to the score bar and, in play, the button. */
export function plopSide(area: Area | null, withButtons: boolean): number {
  if (area === null) return 0;
  const chrome = SCORE_BAR_HEIGHT + (withButtons ? BUTTON_ROW_HEIGHT : 0);
  const byHeight = (area.height - chrome) / PLOP_HEIGHT_PER_SIDE;
  return Math.max(0, Math.floor(Math.min(area.width, byHeight)));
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

/** Paper buttons wrap their label in their own Text. */
const NEW_GAME_LABEL = 'New game';

const NewGameButton = memo(function NewGameButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.buttons}>
      <Button
        mode="contained-tonal"
        icon="refresh"
        onPress={onPress}
        testID="plop-new-game"
        style={styles.button}
      >
        {NEW_GAME_LABEL}
      </Button>
    </View>
  );
});

export function PlopGame({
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
  testID = 'plop-game',
}: PlopGameProps) {
  const [bestBefore, setBestBefore] = useState<number | undefined>(highScore);
  const game = usePlop({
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
  const side = plopSide(area, !isAlarm);
  const geometry = plopGeometry(side);
  const columnStyle = side > 0 ? { width: geometry.width } : styles.columnUnmeasured;
  const boardStyle = { width: geometry.width, height: geometry.height };
  const over = game.over;
  const showOver = over !== null && !game.animating;
  const onContinue = () => {
    if (over !== null) onGameOverContinue?.(over.score);
    game.restart();
  };
  const left = game.state.queue.length;

  return (
    <View style={[styles.root, style]} onLayout={onLayout} testID={testID}>
      <View style={columnStyle}>
        <ScoreBar
          score={game.score}
          best={isAlarm ? undefined : best}
          need={isAlarm ? threshold : undefined}
          info={`Left: ${left}`}
        />
        <View style={boardStyle}>
          {side > 0 && (
            <PlopBoard
              state={game.state}
              side={side}
              aim={game.aim}
              preview={game.preview}
              matching={game.matching}
              showHints={!game.animating}
              disabled={over !== null}
              onAim={game.aimAt}
              onRelease={game.release}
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
        {!isAlarm && <NewGameButton onPress={game.restart} />}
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
  },
  button: { minWidth: 128 },
});
