/**
 * @fileoverview Home: the alarm list, in the style of the Samsung and Google clock apps. This
 * replaces the original's Wakedo clock face, by the maintainer's choice. A top bar with the app's
 * name and the overflow menu (Play Blubbels, Play Plop, Test alarm, Settings, About); a slim strip
 * when something stops the alarms from ringing properly; a big header with the time left until
 * the soonest alarm; the alarms as cards in order of their time of day, each with its switch; and
 * a + button that opens the editor on a new alarm. A tap on a card opens that alarm in the editor,
 * a long press offers to delete it.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, FAB, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DeleteAlarmDialog } from '@/components/alarm-editor';
import {
  AlarmCard,
  EmptyAlarms,
  type ListFormat,
  NextAlarmHeader,
  nextAlarmText,
} from '@/components/alarm-list';
import { alarmTimeText, useFirstWeekday, useIs24HourClock } from '@/components/alarm-time';
import { APP_NAME } from '@/constants/brand';
import { sortByTimeOfDay } from '@/core/alarm/alarms';
import { useMinuteClock } from '@/hooks/useMinuteClock';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAlarmSession } from '@/state/AlarmSessionProvider';
import { useAppState } from '@/state/AppStateProvider';
import type { Alarm } from '@/types/alarm.types';
import { AlarmBlockerBanner } from './home/AlarmBlockerBanner';
import { HomeMenu } from './home/HomeMenu';
import { alarmBlockers } from './permissions';
import { useCapabilitiesRefresh } from './use-capabilities-refresh';
import { usePermissionFix } from './use-permission-fix';

/** The same reading width as the other screens (ScreenScroll). */
const MAX_WIDTH = 640;
/** Room under the last card so the + button never covers its switch. */
const FAB_ROOM = 96;
/** Room either side of the list for the + button on a wide window: 56 px and a gap. */
const FAB_SIDE = 88;

interface DeleteAskProps {
  alarm: Alarm | undefined;
  uses24Hour: boolean;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}

/** The delete question for the alarm that was long pressed. */
function DeleteAsk({ alarm, uses24Hour, onCancel, onConfirm }: DeleteAskProps) {
  return (
    <DeleteAlarmDialog
      visible={alarm !== undefined}
      timeText={alarm === undefined ? '' : alarmTimeText(alarm.time, uses24Hour)}
      label={alarm?.label}
      onCancel={onCancel}
      onConfirm={() => {
        if (alarm !== undefined) {
          onConfirm(alarm.id);
        }
      }}
    />
  );
}

export default function HomeScreen() {
  const navigation = useRootNavigation();
  const { colors } = useTheme();
  const { data, actions, capabilities, platform } = useAppState();
  const { startTest } = useAlarmSession();
  const now = useMinuteClock().getTime();
  const insets = useSafeAreaInsets();
  const fix = usePermissionFix();
  useCapabilitiesRefresh();
  const format: ListFormat = { uses24Hour: useIs24HourClock(), firstDay: useFirstWeekday() };
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { alarms } = data;
  const anyOn = alarms.some((alarm) => alarm.enabled);
  const blockers = alarmBlockers(capabilities, platform.kind, anyOn);
  const sorted = sortByTimeOfDay(alarms);
  const edit = (alarmId: string) => navigation.navigate('AlarmEditor', { alarmId });
  const remove = (id: string) => {
    setDeletingId(null);
    actions.deleteAlarm(id);
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
      testID="home-screen"
    >
      <Appbar.Header mode="small">
        <Appbar.Content title={APP_NAME} />
        <HomeMenu
          onPlay={() => navigation.navigate('Play')}
          onPlayPlop={() => navigation.navigate('Plop')}
          onTestAlarm={startTest}
          onSettings={() => navigation.navigate('Settings')}
          onAbout={() => navigation.navigate('About')}
        />
      </Appbar.Header>
      <AlarmBlockerBanner blockers={blockers} kind={platform.kind} onFix={fix} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: FAB_ROOM + insets.bottom }]}
        testID="alarm-list"
      >
        <NextAlarmHeader text={nextAlarmText(alarms, now, format.uses24Hour)} />
        {sorted.length === 0 ? <EmptyAlarms /> : null}
        <View style={styles.cards}>
          {sorted.map((alarm) => (
            <AlarmCard
              key={alarm.id}
              alarm={alarm}
              now={now}
              format={format}
              onEdit={edit}
              onDelete={setDeletingId}
              onToggle={actions.setAlarmEnabled}
            />
          ))}
        </View>
      </ScrollView>
      <View style={[styles.fabLane, { bottom: 16 + insets.bottom }]}>
        <View style={styles.fabColumn}>
          <FAB
            icon="plus"
            onPress={() => navigation.navigate('AlarmEditor', {})}
            accessibilityLabel="Add alarm"
            testID="add-alarm"
          />
        </View>
      </View>
      <DeleteAsk
        alarm={alarms.find((alarm) => alarm.id === deletingId)}
        uses24Hour={format.uses24Hour}
        onCancel={() => setDeletingId(null)}
        onConfirm={remove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  cards: { gap: 12, paddingHorizontal: 16 },
  // The + button keeps to the right of the list's column: over its edge on a phone, beside the
  // cards on a wide window, where it would otherwise sit on the last card's switch.
  fabLane: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  fabColumn: {
    width: '100%',
    maxWidth: MAX_WIDTH + 2 * FAB_SIDE,
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    pointerEvents: 'box-none',
  },
});
