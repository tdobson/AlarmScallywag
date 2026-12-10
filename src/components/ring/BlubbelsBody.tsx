/**
 * @fileoverview The game alarm (AlarmBlubbels): the ring's game in alarm mode, Blubbels or (new)
 * Plop, whichever the session picked. Every move is activity, which pauses the sound; the end of a
 * game reports the score. The game stays playable while snoozing and after the alarm gave up, as
 * in the original, where the board never went away.
 *
 * The game-over message hands control back: OK after a winning game leaves the Ring screen, OK
 * after a losing one acknowledges it and a new game starts.
 *
 * Ported from EvilAlarm's src/modules/alarm_blubbels.cpp, Copyright (C) 2010-2011 Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlubbelsGame, type BlubbelsGameProps } from '@/components/blubbels/BlubbelsGame';
import { PlopGame } from '@/components/plop/PlopGame';
import { useLatest } from '@/components/wakedo/useLatest';
import type { SessionState } from '@/types/alarm.types';
import type { SessionInput } from '@/types/state.types';

export type GameOptions = Pick<BlubbelsGameProps, 'seed' | 'animate' | 'initialState'>;

export interface BlubbelsBodyProps {
  session: SessionState;
  threshold: number;
  send: (event: SessionInput) => void;
  close: () => void;
  gameOptions?: GameOptions;
}

export function BlubbelsBody({ session, threshold, send, close, gameOptions }: BlubbelsBodyProps) {
  const dismissed = session.phase === 'dismissed';
  // A restored session may still hold the result of a game this board never showed.
  const [staleGameOver] = useState(session.gameOver !== null && !session.gameOver.passed);
  const latestSend = useLatest(send);
  useEffect(() => {
    if (staleGameOver) {
      latestSend.current({ type: 'ackGameOver' });
    }
  }, [staleGameOver, latestSend]);

  const shared = {
    mode: 'alarm',
    threshold,
    onActivity: () => send({ type: 'activity' }),
    onGameOver: (score: number) => send({ type: 'gameOver', score }),
    onGameOverContinue: () => (dismissed ? close() : send({ type: 'ackGameOver' })),
    style: styles.game,
  } as const;

  return (
    <View style={styles.body}>
      {session.game === 'plop' ? (
        <PlopGame
          {...shared}
          testID="ring-plop"
          seed={gameOptions?.seed}
          animate={gameOptions?.animate}
        />
      ) : (
        <BlubbelsGame {...shared} testID="ring-blubbels" {...gameOptions} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignSelf: 'stretch', padding: 8 },
  // Score bar straight under the header: centred, a tall phone left a wide gap above the board.
  game: { justifyContent: 'flex-start' },
});
