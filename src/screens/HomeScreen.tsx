/**
 * @fileoverview Home: the Wakedo card filling the screen. The front is the clock; the bell corner
 * turns it over to the alarm settings (time wheels, switch, links to the history and the alarm
 * type). An overflow menu in the top right corner of the art holds Play Blubbels, Test alarm,
 * Settings and About, and a slim strip on top says when something stops the alarm from ringing
 * properly.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlipCard, useWallClock, WakedoBack, WakedoFront } from '@/components/wakedo';
import { useContainerSize } from '@/components/wakedo/useContainerSize';
import { WAKEDO_COLORS } from '@/constants/theme';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import { AlarmBlockerBanner } from './home/AlarmBlockerBanner';
import { HomeMenu } from './home/HomeMenu';
import { alarmTypeName, untilTextFor } from './home/home-text';
import { menuAnchor } from './home/menu-anchor';
import { alarmBlockers } from './permissions';
import { useCapabilitiesRefresh } from './use-capabilities-refresh';
import { usePermissionFix } from './use-permission-fix';

export default function HomeScreen() {
  const navigation = useRootNavigation();
  const { data, actions, capabilities, platform } = useAppState();
  const { startTest } = useAlarmSession();
  const now = useWallClock();
  const insets = useSafeAreaInsets();
  const fix = usePermissionFix();
  const [flipped, setFlipped] = useState(false);
  const card = useContainerSize();
  useCapabilitiesRefresh();

  const { alarm } = data;
  const toggleFlipped = () => setFlipped((value) => !value);
  const blockers = alarmBlockers(capabilities, platform.kind, alarm.enabled);

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
      testID="home-screen"
    >
      <AlarmBlockerBanner blockers={blockers} kind={platform.kind} onFix={fix} />
      <View style={styles.card} onLayout={card.onLayout}>
        <FlipCard
          flipped={flipped}
          testID="home-card"
          front={
            <WakedoFront
              now={now}
              alarm={alarm.enabled ? alarm.time : null}
              onFlip={toggleFlipped}
            />
          }
          back={
            <WakedoBack
              hours={alarm.time.hours}
              minutes={alarm.time.minutes}
              alarmOn={alarm.enabled}
              untilText={untilTextFor(alarm, now)}
              alarmTypeName={alarmTypeName(data.settings.module)}
              onChangeTime={actions.setAlarmTime}
              onToggleAlarm={actions.setAlarmEnabled}
              onPressHistory={() => navigation.navigate('History')}
              onPressAlarmType={() => navigation.navigate('AlarmType')}
              onFlip={toggleFlipped}
            />
          }
        />
        <View style={[styles.menu, menuAnchor(card.size)]}>
          <HomeMenu
            onPlay={() => navigation.navigate('Play')}
            onTestAlarm={startTest}
            onSettings={() => navigation.navigate('Settings')}
            onAbout={() => navigation.navigate('About')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: WAKEDO_COLORS.background },
  card: { flex: 1 },
  menu: { position: 'absolute' },
});
