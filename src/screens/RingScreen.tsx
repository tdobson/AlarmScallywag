/**
 * @fileoverview The screen shown while the alarm rings (the alarm dialogs of the original). The
 * navigator shows it, and only it, while there is a session. It keeps the display on, blocks the
 * Android back button while the alarm is live, and leaves by itself once the session is
 * dismissed, except after a winning Blubbels game, which waits for OK under "Congratulations!".
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { RingView } from '@/components/ring/RingView';
import { closesByItself } from '@/components/ring/ring-text';
import { WAKEDO_COLORS } from '@/constants/theme';
import { useAlarmScreenGuards } from '@/hooks/useAlarmScreenGuards';
import { useAlarmMotion, useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';

export default function RingScreen() {
  const { session, now, send, close } = useAlarmSession();
  const motion = useAlarmMotion();
  const { data } = useAppState();
  const leaving = session !== null && closesByItself(session);
  useAlarmScreenGuards(session !== null && session.phase !== 'dismissed');

  useEffect(() => {
    if (leaving) {
      close();
    }
  }, [leaving, close]);

  if (session === null) {
    return <View style={styles.empty} />;
  }
  return (
    <RingView
      session={session}
      settings={data.settings}
      now={now}
      motion={motion}
      send={send}
      close={close}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, backgroundColor: WAKEDO_COLORS.background },
});
