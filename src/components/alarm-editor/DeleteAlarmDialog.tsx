/**
 * @fileoverview "Delete this alarm?", from the editor's delete button and a long press on an
 * alarm in the list.
 */
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useDialogStyle, useEscapeOnWeb } from '@/components/ui';

export interface DeleteAlarmDialogProps {
  visible: boolean;
  /** The alarm's time as the list shows it, e.g. "07:30" or "7:30 AM". */
  timeText: string;
  label?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Paper wraps these in its own Text. */
const LABELS = { title: 'Delete this alarm?', cancel: 'Cancel', delete: 'Delete' } as const;

export function DeleteAlarmDialog({
  visible,
  timeText,
  label = '',
  onCancel,
  onConfirm,
}: DeleteAlarmDialogProps) {
  const dialogStyle = useDialogStyle();
  useEscapeOnWeb(visible, onCancel);
  const name = label === '' ? `The ${timeText} alarm` : `The ${timeText} alarm (${label})`;
  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onCancel}
        style={dialogStyle}
        testID="delete-alarm-dialog"
      >
        <Dialog.Title>{LABELS.title}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">{`${name} goes for good.`}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel} testID="delete-alarm-cancel">
            {LABELS.cancel}
          </Button>
          <Button onPress={onConfirm} testID="delete-alarm-confirm">
            {LABELS.delete}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
