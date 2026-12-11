/**
 * @fileoverview Home: the Wakedo card filling the screen. The front is the clock, showing the
 * soonest alarm; the bell corner turns it over to the alarm settings, a Material page for the
 * first alarm of the list (the time with the system time picker, the alarm switch, links to the
 * history and the alarm type). While the settings show, Android's
 * back button turns the card back. An overflow menu in the top right corner holds Play Blubbels,
 * Test alarm, Settings and About, and a slim strip on top says when something stops the alarm
 * from ringing properly.
 */
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlarmSetupPanel } from '@/components/alarm-setup';
import { FlipCard, useWallClock, WakedoFront } from '@/components/wakedo';
import { useContainerSize } from '@/components/wakedo/useContainerSize';
import { WAKEDO_COLORS } from '@/constants/theme';
import { upcomingRing } from '@/core/alarm/schedule';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import { AlarmBlockerBanner } from './home/AlarmBlockerBanner';
import { HomeMenu } from './home/HomeMenu';
import { alarmTypeName, untilTextFor } from './home/home-text';
import { menuAnchor } from './home/menu-anchor';
import { alarmBlockers } from './permissions';
import { useCapabilitiesRefresh } from './use-capabilities-refresh';
import { useFirstAlarm } from './use-first-alarm';
import { usePermissionFix } from './use-permission-fix';

/**
 * While the settings side shows and Home is the screen in front, the hardware back button turns
 * the card back to the clock instead of leaving the app. Only while focused, so Back on Previous
 * alarms (opened from the settings side) still goes back to Home.
 */
function useBackFlipsToFront(flipped: boolean, showFront: () => void): void {
  useFocusEffect(
    useCallback(() => {
      if (!flipped) {
        return undefined;
      }
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        showFront();
        return true;
      });
      return () => subscription.remove();
    }, [flipped, showFront]),
  );
}

export default function HomeScreen() {
  const navigation = useRootNavigation();
  const { data, capabilities, platform } = useAppState();
  const first = useFirstAlarm();
  const { startTest } = useAlarmSession();
  const now = useWallClock();
  const insets = useSafeAreaInsets();
  const fix = usePermissionFix();
  const [flipped, setFlipped] = useState(false);
  const card = useContainerSize();
  useCapabilitiesRefresh();
  const showFront = useCallback(() => setFlipped(false), []);
  useBackFlipsToFront(flipped, showFront);

  const { alarm } = first;
  const next = upcomingRing(data.alarms, now.getTime());
  const toggleFlipped = () => setFlipped((value) => !value);
  const anyOn = data.alarms.some((candidate) => candidate.enabled);
  const blockers = alarmBlockers(capabilities, platform.kind, anyOn);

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
              alarm={next === null ? null : next.alarm.time}
              onFlip={toggleFlipped}
            />
          }
          back={
            <AlarmSetupPanel
              hours={alarm.time.hours}
              minutes={alarm.time.minutes}
              alarmOn={alarm.enabled}
              untilText={untilTextFor(alarm, now)}
              alarmTypeName={alarmTypeName(alarm.module)}
              onChangeTime={first.setTime}
              onToggleAlarm={first.setEnabled}
              onPressHistory={() => navigation.navigate('History')}
              onPressAlarmType={() => navigation.navigate('AlarmType')}
              onFlip={showFront}
            />
          }
        />
        <View style={[styles.menu, menuAnchor(card.size, flipped)]}>
          <HomeMenu
            onPlay={() => navigation.navigate('Play')}
            onPlayPlop={() => navigation.navigate('Plop')}
            onTestAlarm={startTest}
            onSettings={() => navigation.navigate('Settings')}
            onAbout={() => navigation.navigate('About')}
            onBar={flipped}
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
