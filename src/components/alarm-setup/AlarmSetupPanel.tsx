/**
 * @fileoverview The alarm settings on the back of the Home card, as a standard Material page: a
 * top bar whose back arrow turns the card back to the clock, the alarm time in large type (tap it
 * for the system time picker), the alarm switch with the time left, and rows that open Previous
 * alarms and the alarm type. Presentational: props in, callbacks out.
 */
import type { ReactNode } from 'react';
import { ScrollView, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Appbar, Divider, List, useTheme } from 'react-native-paper';
import type { Size } from '@/components/wakedo/layout';
import { useContainerSize } from '@/components/wakedo/useContainerSize';
import type { AlarmTime } from '@/types/alarm.types';
import { AlarmSwitchItem } from './AlarmSwitchItem';
import { TimePickerField } from './TimePickerField';
import { useIs24HourClock } from './use-is-24-hour-clock';

export interface AlarmSetupPanelProps {
  hours: number;
  minutes: number;
  alarmOn: boolean;
  /** The time left, e.g. "9 hours 36 minutes", while the alarm is on; else null. */
  untilText: string | null;
  /** The alarm type's name, e.g. "Blubbels". */
  alarmTypeName: string;
  onChangeTime: (time: AlarmTime) => void;
  onToggleAlarm: (on: boolean) => void;
  onPressHistory: () => void;
  onPressAlarmType: () => void;
  /** Back to the clock. */
  onFlip: () => void;
  testID?: string;
}

/** The same reading width as the other screens (ScreenScroll). */
const MAX_WIDTH = 640;
/** Side by side, the time and the rows may spread a little wider. */
const WIDE_MAX_WIDTH = 960;
/** Below this height a wide page puts the time beside the rows, so all of it fits. */
const SIDE_BY_SIDE_BELOW = 520;

/** A phone held sideways: too short for the column, wide enough for two. */
function isLandscapePhone(size: Size): boolean {
  return size.height < SIDE_BY_SIDE_BELOW && size.width >= size.height * 1.2;
}

/** What List.Item hands its left and right sides (the right gets no style on some versions). */
interface ListSideProps {
  color: string;
  style?: StyleProp<ViewStyle>;
}

/** A List.Item side icon, keeping the margins Paper hands it. */
function listIcon(icon: string) {
  return ({ color, style }: ListSideProps) => <List.Icon color={color} style={style} icon={icon} />;
}

const chevron = listIcon('chevron-right');
const historyIcon = listIcon('history');
const typeIcon = listIcon('puzzle-outline');

/** "Rings in 9 hours 36 minutes" under the switch, only while the alarm is on. */
function untilLine({ alarmOn, untilText }: AlarmSetupPanelProps): ReactNode {
  if (!alarmOn || untilText === null) {
    return undefined;
  }
  return <Text testID="until-alarm">Rings in {untilText}</Text>;
}

export function AlarmSetupPanel(props: AlarmSetupPanelProps) {
  const theme = useTheme();
  const uses24Hour = useIs24HourClock();
  const { size, onLayout } = useContainerSize();
  const wide = isLandscapePhone(size);
  const time = { hours: props.hours, minutes: props.minutes };
  return (
    <View
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      onLayout={onLayout}
      testID={props.testID}
    >
      <Appbar.Header statusBarHeight={0} mode="small">
        <Appbar.BackAction
          onPress={props.onFlip}
          accessibilityLabel="Back to the clock"
          testID="alarm-setup-close"
        />
        <Appbar.Content title="Alarm" />
      </Appbar.Header>
      <ScrollView
        contentContainerStyle={wide ? styles.contentWide : styles.content}
        // This page sits behind the clock as the back of the card, and Android draws a
        // ScrollView's indicator through the front face. The page rarely needs scrolling.
        showsVerticalScrollIndicator={false}
      >
        <View style={wide ? styles.timeWide : styles.time}>
          <TimePickerField
            time={time}
            uses24Hour={uses24Hour}
            dimmed={!props.alarmOn}
            onChange={props.onChangeTime}
          />
        </View>
        <View style={wide ? styles.rowsWide : undefined}>
          <AlarmSwitchItem
            description={untilLine(props)}
            value={props.alarmOn}
            onValueChange={props.onToggleAlarm}
            testID="alarm-switch"
          />
          <Divider style={styles.divider} />
          <List.Item
            title="Previous alarms"
            description="Pick a time you used before"
            left={historyIcon}
            right={chevron}
            onPress={props.onPressHistory}
            accessibilityRole="button"
            testID="link-history"
          />
          <List.Item
            title="Alarm type"
            description={props.alarmTypeName}
            left={typeIcon}
            right={chevron}
            onPress={props.onPressAlarmType}
            accessibilityRole="button"
            testID="link-alarm-type"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingBottom: 24 },
  contentWide: {
    width: '100%',
    maxWidth: WIDE_MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  time: { alignItems: 'center', paddingTop: 24, paddingBottom: 16 },
  timeWide: { flex: 1, alignItems: 'center' },
  rowsWide: { flex: 1.4 },
  divider: { marginVertical: 8 },
});
