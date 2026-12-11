/**
 * @fileoverview iOS: the system time wheels in a Paper dialog, with Cancel and Set. Android uses
 * the system clock dialog instead (see TimePickerField), the web the browser's time input.
 */
import RNDateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';
import type { AlarmTime } from '@/types/alarm.types';
import { dateAt, timeOf } from './time-format';

export interface IosTimeDialogProps {
  visible: boolean;
  time: AlarmTime;
  uses24Hour: boolean;
  onCancel: () => void;
  onSet: (time: AlarmTime) => void;
}

/** Paper wraps these in its own Text. */
const LABELS = { title: 'Alarm time', cancel: 'Cancel', set: 'Set' } as const;

export function IosTimeDialog({ visible, time, uses24Hour, onCancel, onSet }: IosTimeDialogProps) {
  const [picked, setPicked] = useState(() => dateAt(time));
  useEffect(() => {
    if (visible) {
      setPicked(dateAt(time));
    }
  }, [visible, time]);
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel} testID="alarm-time-dialog">
        <Dialog.Title>{LABELS.title}</Dialog.Title>
        <Dialog.Content style={styles.content}>
          <RNDateTimePicker
            mode="time"
            display="spinner"
            themeVariant="dark"
            locale={uses24Hour ? 'en-GB' : 'en-US'}
            value={picked}
            onValueChange={(_event, date) => setPicked(date)}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel} testID="alarm-time-cancel">
            {LABELS.cancel}
          </Button>
          <Button onPress={() => onSet(timeOf(picked))} testID="alarm-time-set">
            {LABELS.set}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center' },
});
