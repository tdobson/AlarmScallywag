/**
 * @fileoverview Dev-only preview of the Blubbels game. Open the web build with ?preview=blubbels.
 * Optional query parameters:
 *   mode=alarm      play as the alarm does (no Undo or New game, "Need: N")
 *   threshold=N     points needed in alarm mode
 *   seed=N          the same board every time
 *   board=last      start one move from the end, to see the game-over message
 *   best=N          a best score to beat in play mode
 *   still=1         no animations
 *   view=board      the bare board with the original's score badge, driven by useBlubbels
 */
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { BlubbelsBoard } from '@/components/blubbels/BlubbelsBoard';
import { BlubbelsGame } from '@/components/blubbels/BlubbelsGame';
import { nearlyFinishedGame } from '@/components/blubbels/test-boards';
import { paperTheme, WAKEDO_COLORS } from '@/constants/theme';
import { useBlubbels } from '@/hooks/useBlubbels';
import type { Cell } from '@/types/blubbels.types';

function queryParams(): URLSearchParams {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

function numberParam(params: URLSearchParams, name: string): number | undefined {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

interface BareBoardProps {
  seed?: number;
  animate: boolean;
}

/**
 * The board and the hook on their own, as GameWidget looked: the score sits on the board. When
 * the game is over the next tap or click starts a new one.
 */
function BareBoard({ seed, animate }: BareBoardProps) {
  const game = useBlubbels({ seed, animate });
  const orRestart = (handler: (cell: Cell | null) => void) =>
    game.over === null ? handler : () => game.restart();
  return (
    <BlubbelsBoard
      state={game.state}
      selection={game.selection}
      showScore
      onCellPress={orRestart(game.tapCell)}
      onCellClick={orRestart(game.clickCell)}
      onCellHover={game.hoverCell}
    />
  );
}

export default function BlubbelsPreview() {
  const [params] = useState(queryParams);
  const [best, setBest] = useState(() => numberParam(params, 'best') ?? 0);
  const animate = params.get('still') !== '1';
  const initialState = params.get('board') === 'last' ? nearlyFinishedGame({ animate }) : undefined;

  return (
    <PaperProvider theme={paperTheme}>
      <View style={styles.screen}>
        <View style={styles.column}>
          {params.get('view') === 'board' ? (
            <BareBoard seed={numberParam(params, 'seed')} animate={animate} />
          ) : (
            <BlubbelsGame
              mode={params.get('mode') === 'alarm' ? 'alarm' : 'play'}
              threshold={numberParam(params, 'threshold')}
              highScore={best}
              seed={numberParam(params, 'seed')}
              animate={animate}
              initialState={initialState}
              onGameOver={(score) => setBest((previous) => Math.max(previous, score))}
            />
          )}
        </View>
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: WAKEDO_COLORS.background,
  },
  column: { flex: 1, width: '100%', maxWidth: 900 },
});
