/**
 * @fileoverview The rows under the repeat days in the alarm editor: the label, the alarm type
 * (opens Alarm type for this alarm) and Previous times (opens the history to pick a time).
 */
import { StyleSheet } from 'react-native';
import { Divider, List, TextInput } from 'react-native-paper';
import { alarmTypeName } from '@/components/alarm-list';
import { chevronIcon, listIcon } from '@/components/ui';
import { MAX_LABEL_LENGTH } from '@/core/alarm/alarms';
import type { AlarmModuleId } from '@/types/alarm.types';

export interface EditorRowsProps {
  label: string;
  module: AlarmModuleId;
  onChangeLabel: (label: string) => void;
  onPressAlarmType: () => void;
  onPressHistory: () => void;
}

const typeIcon = listIcon('puzzle-outline');
const historyIcon = listIcon('history');

export function EditorRows({
  label,
  module,
  onChangeLabel,
  onPressAlarmType,
  onPressHistory,
}: EditorRowsProps) {
  return (
    <>
      <TextInput
        mode="outlined"
        label="Label"
        placeholder="Wake up, Gym, Bins out"
        value={label}
        onChangeText={onChangeLabel}
        maxLength={MAX_LABEL_LENGTH}
        autoCapitalize="sentences"
        returnKeyType="done"
        style={styles.label}
        testID="editor-label"
      />
      <Divider style={styles.divider} />
      <List.Item
        title="Alarm type"
        description={alarmTypeName(module)}
        left={typeIcon}
        right={chevronIcon}
        onPress={onPressAlarmType}
        accessibilityRole="button"
        testID="editor-alarm-type"
      />
      <List.Item
        title="Previous times"
        description="Pick a time you used before"
        left={historyIcon}
        right={chevronIcon}
        onPress={onPressHistory}
        accessibilityRole="button"
        testID="editor-history"
      />
    </>
  );
}

const styles = StyleSheet.create({
  label: { marginHorizontal: 16, marginTop: 8 },
  divider: { marginTop: 16, marginBottom: 8 },
});
