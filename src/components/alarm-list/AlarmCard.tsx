/**
 * @fileoverview One alarm in the list, as a card in the style of Samsung's and Google's clock
 * apps: its label (if any) on top, the time large, then its days (the seven letters of a
 * repeating alarm, or "Today", "Tomorrow" or a date for a one-shot one) and its type, with the on
 * and off switch on the right. A tap opens the alarm in the editor, a long press (or a right click
 * in a browser) offers to delete it. Drawn dimmed while it is off.
 *
 * As in SwitchListItem, the switch area carries the role and the state for screen readers and the
 * keyboard, and the Switch in it only shows them. It lies over the end of the card's main area, so
 * that area's ripple and hover reach across the whole card instead of stopping at the switch.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Switch, Text, TouchableRipple, useTheme } from 'react-native-paper';
import { formatAlarmTime } from '@/components/alarm-time/time-format';
import { A11yHidden, contextMenuProps } from '@/components/ui';
import { isRepeating } from '@/core/alarm/schedule';
import type { Alarm } from '@/types/alarm.types';
import { DayLetters } from './DayLetters';
import {
  alarmCardLabel,
  alarmSwitchLabel,
  alarmTypeName,
  type ListFormat,
  oneShotDayText,
} from './list-text';

export interface AlarmCardProps {
  alarm: Alarm;
  /** Epoch ms, for "Today" and "Tomorrow". */
  now: number;
  format: ListFormat;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
}

const ACTIONS = [{ name: 'delete', label: 'Delete' }];
const HINT = 'Opens the alarm. Long press to delete it.';

interface CardTextProps {
  alarm: Alarm;
  now: number;
  format: ListFormat;
}

function CardText({ alarm, now, format }: CardTextProps) {
  const { colors } = useTheme();
  const on = alarm.enabled;
  const strong = on ? colors.onSurface : colors.onSurfaceVariant;
  const dim = { color: colors.onSurfaceVariant };
  const { time, period } = formatAlarmTime(alarm.time, format.uses24Hour);
  const testID = `alarm-card-${alarm.id}`;
  return (
    <View style={styles.text}>
      {alarm.label === '' ? null : (
        <Text variant="titleSmall" numberOfLines={1} style={dim} testID={`${testID}-label`}>
          {alarm.label}
        </Text>
      )}
      <View style={styles.timeRow}>
        <Text
          variant="displaySmall"
          style={[styles.time, { color: strong }]}
          testID={`${testID}-time`}
        >
          {time}
        </Text>
        {period === null ? null : (
          <Text variant="titleMedium" style={{ color: strong }}>
            {period}
          </Text>
        )}
      </View>
      <View style={styles.whenRow}>
        {isRepeating(alarm) ? (
          <DayLetters
            days={alarm.repeatDays}
            firstDay={format.firstDay}
            on={on}
            testID={`${testID}-days`}
          />
        ) : (
          <Text variant="bodyMedium" style={{ color: strong }} testID={`${testID}-day`}>
            {oneShotDayText(alarm, now)}
          </Text>
        )}
        <Text variant="bodyMedium" numberOfLines={1} style={[styles.type, dim]}>
          {alarmTypeName(alarm.module)}
        </Text>
      </View>
    </View>
  );
}

export function AlarmCard({ alarm, now, format, onEdit, onDelete, onToggle }: AlarmCardProps) {
  const { colors } = useTheme();
  const { id, enabled } = alarm;
  const testID = `alarm-card-${id}`;
  return (
    <View
      style={[styles.card, { backgroundColor: colors.elevation.level2 }]}
      testID={testID}
      {...contextMenuProps(() => onDelete(id))}
    >
      <TouchableRipple
        onPress={() => onEdit(id)}
        onLongPress={() => onDelete(id)}
        delayLongPress={500}
        style={styles.main}
        accessibilityRole="button"
        accessibilityLabel={alarmCardLabel(alarm, now, format)}
        accessibilityHint={HINT}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={() => onDelete(id)}
        testID={`${testID}-open`}
      >
        <CardText alarm={alarm} now={now} format={format} />
      </TouchableRipple>
      <Pressable
        onPress={() => onToggle(id, !enabled)}
        style={styles.switchArea}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled }}
        aria-checked={enabled}
        accessibilityLabel={alarmSwitchLabel(alarm, format.uses24Hour)}
        testID={`${testID}-switch`}
      >
        <A11yHidden>
          <Switch value={enabled} onValueChange={(value) => onToggle(id, value)} />
        </A11yHidden>
      </Pressable>
    </View>
  );
}

/** The switch column: the switch with 8 px before it and 20 px after it. */
const SWITCH_AREA_WIDTH = 84;

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden' },
  main: { paddingLeft: 20, paddingRight: SWITCH_AREA_WIDTH, paddingVertical: 14 },
  text: { gap: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  time: { fontVariant: ['tabular-nums'] },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 20 },
  type: { flexShrink: 1 },
  switchArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: SWITCH_AREA_WIDTH,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 20,
  },
});
