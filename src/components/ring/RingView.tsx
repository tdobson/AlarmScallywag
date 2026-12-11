/**
 * @fileoverview Everything the Ring screen shows, from the session and settings: the header (time,
 * state, countdown, Snooze and Stop) and the body of the alarm type. Takes plain props so tests
 * and the dev preview can drive it without the providers. On a wide screen the header sits on the
 * left of the body, as AlarmBlubbels laid its label and buttons beside the game.
 *
 * Ported from EvilAlarm's src/modules/alarm.cpp and alarm_blubbels.cpp, Copyright (C) 2010-2011
 * Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WAKEDO_COLORS } from '@/constants/theme';
import { snoozeButton } from '@/core/alarm/session';
import type { AlarmMotion } from '@/hooks/useAlarmSensors';
import type { AlarmSettings, SessionState } from '@/types/alarm.types';
import type { SessionInput } from '@/types/state.types';
import { BigStopButton } from './BigStopButton';
import { BlubbelsBody, type GameOptions } from './BlubbelsBody';
import { MovementBody } from './MovementBody';
import { RingHeader } from './RingHeader';
import { gaveUpNote, ringRemaining, ringTitle, stopPlacement } from './ring-text';

export interface RingViewProps {
  session: SessionState;
  settings: AlarmSettings;
  /** The label of the alarm that rings ('' or left out for none). */
  label?: string;
  /** Epoch ms of the last tick. */
  now: number;
  motion: AlarmMotion;
  send: (event: SessionInput) => void;
  close: () => void;
  /** Seed, animation and starting board for the Blubbels game (tests and previews). */
  gameOptions?: GameOptions;
}

interface BodyProps extends RingViewProps {
  bodyStop: boolean;
  onStop: () => void;
}

function RingBody(props: BodyProps) {
  const { session, settings, motion, send, close, gameOptions, bodyStop, onStop } = props;
  switch (session.module) {
    case 'blubbels':
      return (
        <BlubbelsBody
          session={session}
          threshold={settings.blubbelsThreshold}
          send={send}
          close={close}
          gameOptions={gameOptions}
        />
      );
    case 'movement':
      return (
        <MovementBody
          phase={session.phase}
          motion={motion}
          threshold={settings.movementThreshold}
          chargerStops={settings.turnOffViaCharger}
          showStop={bodyStop}
          onStop={onStop}
        />
      );
    case 'normal':
      return (
        <View style={styles.normal} testID="ring-normal">
          {bodyStop && <BigStopButton onPress={onStop} />}
        </View>
      );
  }
}

export function RingView(props: RingViewProps) {
  const { session, settings, now, motion, send, label = '' } = props;
  const { width, height } = useWindowDimensions();
  const wide = width > height * 1.2;
  const placement = stopPlacement(session, settings, motion.available);
  const onStop = () => send({ type: 'stop' });
  return (
    <SafeAreaView style={styles.screen} testID="ring-screen">
      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={wide ? styles.sideWide : undefined}>
          <RingHeader
            now={now}
            label={label}
            title={ringTitle(session)}
            remaining={ringRemaining(session, settings, now)}
            test={session.test}
            note={session.phase === 'gaveUp' ? gaveUpNote(settings) : undefined}
            snooze={snoozeButton(session, settings)}
            showStop={placement === 'header'}
            onSnooze={() => send({ type: 'snooze' })}
            onStop={onStop}
          />
        </View>
        <RingBody {...props} bodyStop={placement === 'body'} onStop={onStop} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: WAKEDO_COLORS.background },
  layout: { flex: 1 },
  layoutWide: { flexDirection: 'row' },
  sideWide: { width: 360, justifyContent: 'center' },
  normal: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', paddingBottom: 48 },
});
