/**
 * @fileoverview The alarm editor, in the style of Samsung's clock app: the time in large type
 * (tap it for the system time picker) with the time left until it would ring, the repeat days,
 * a label, and rows that open Alarm type and Previous times for this alarm. Cancel and Save sit
 * at the foot; Save stores the changes and switches the alarm on, while Cancel, the back arrow and
 * Android's back button leave without saving. An alarm that already exists has a delete button
 * in the top bar. New alarms start at the next whole hour, once, of the default type.
 *
 * Several alarms with repeat days are new in this port (the original had one alarm and set it on
 * the back of the Wakedo clock).
 */
import { type RouteProp, useRoute } from '@react-navigation/native';
import { type ReactNode, useCallback, useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text, useTheme } from 'react-native-paper';
import { DeleteAlarmDialog, EditorActions, RepeatDayPicker } from '@/components/alarm-editor';
import {
  alarmTimeText,
  TimePickerField,
  useFirstWeekday,
  useIs24HourClock,
} from '@/components/alarm-time';
import { nextTrigger } from '@/core/alarm/schedule';
import { timeLeftText } from '@/core/alarm/time';
import { useMinuteClock } from '@/hooks/useMinuteClock';
import type { RootStackParamList } from '@/navigation/navigation.types';
import { SCREEN_TITLES } from '@/navigation/navigation-theme';
import { type RootNavigation, useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import { EditorRows } from './alarm-editor/EditorRows';
import { savedFields } from './alarm-editor/editor-draft';
import { useEditorDraft } from './alarm-editor/use-editor-draft';

const MAX_WIDTH = 640;

/** "Add alarm" or "Edit alarm" in the top bar, and the delete button for an existing alarm. */
function useEditorHeader(navigation: RootNavigation, existing: boolean, onDelete: () => void) {
  useLayoutEffect(() => {
    const headerRight = ({ tintColor }: { tintColor?: string }): ReactNode => (
      <IconButton
        icon="delete-outline"
        iconColor={tintColor}
        size={24}
        onPress={onDelete}
        style={styles.delete}
        accessibilityLabel="Delete alarm"
        testID="editor-delete"
      />
    );
    navigation.setOptions({
      title: existing ? SCREEN_TITLES.EditAlarm : SCREEN_TITLES.AddAlarm,
      headerRight: existing ? headerRight : undefined,
    });
  }, [navigation, existing, onDelete]);
}

export default function AlarmEditorScreen() {
  const navigation = useRootNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'AlarmEditor'>>();
  const { colors } = useTheme();
  const { actions } = useAppState();
  const { draft, update } = useEditorDraft(route.params?.alarmId);
  const uses24Hour = useIs24HourClock();
  const firstDay = useFirstWeekday();
  const now = useMinuteClock().getTime();
  const [asking, setAsking] = useState(false);
  const { alarmId } = draft;
  const askToDelete = useCallback(() => setAsking(true), []);
  useEditorHeader(navigation, alarmId !== null, askToDelete);

  // popTo, not goBack: an editor opened from a link has no Home under it to go back to.
  const leave = () => navigation.popTo('Home');
  const save = () => {
    const fields = savedFields(draft);
    if (alarmId === null) {
      actions.addAlarm(fields);
    } else {
      actions.updateAlarm(alarmId, fields);
    }
    leave();
  };
  const remove = () => {
    setAsking(false);
    if (alarmId !== null) {
      actions.deleteAlarm(alarmId);
    }
    leave();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="alarm-editor">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.time}>
          <TimePickerField
            time={draft.time}
            uses24Hour={uses24Hour}
            onChange={(time) => update({ time })}
          />
          <Text
            variant="bodyMedium"
            style={{ color: colors.onSurfaceVariant }}
            testID="editor-time-left"
          >
            {`Alarm in ${timeLeftText(nextTrigger(draft, now), now)}`}
          </Text>
        </View>
        <RepeatDayPicker
          days={draft.repeatDays}
          firstDay={firstDay}
          onChange={(repeatDays) => update({ repeatDays })}
        />
        <EditorRows
          label={draft.label}
          module={draft.module}
          onChangeLabel={(label) => update({ label })}
          onPressAlarmType={() => navigation.navigate('AlarmType')}
          onPressHistory={() => navigation.navigate('History')}
        />
      </ScrollView>
      <EditorActions onCancel={leave} onSave={save} />
      <DeleteAlarmDialog
        visible={asking}
        timeText={alarmTimeText(draft.time, uses24Hour)}
        label={draft.label.trim()}
        onCancel={() => setAsking(false)}
        onConfirm={remove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingBottom: 24 },
  time: { alignItems: 'center', paddingTop: 24, paddingBottom: 16, gap: 4 },
  // A 48 x 48 touch target, as Appbar.Action has (and the menu button on Home).
  delete: { margin: 0, marginRight: 4, width: 48, height: 48, borderRadius: 24 },
});
