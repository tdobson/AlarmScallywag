/**
 * @fileoverview "Do you really want to remove all history entries?", as in settings.cpp.
 *
 * Ported from EvilAlarm's src/settings.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useDialogStyle, useEscapeOnWeb } from '@/components/ui';

export interface ClearHistoryDialogProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Paper wraps these in its own Text. */
const LABELS = { title: 'Clear alarm history?', cancel: 'Cancel', clear: 'Clear' } as const;

export function ClearHistoryDialog({ visible, onCancel, onConfirm }: ClearHistoryDialogProps) {
  const dialogStyle = useDialogStyle();
  useEscapeOnWeb(visible, onCancel);
  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onCancel}
        style={dialogStyle}
        testID="clear-history-dialog"
      >
        <Dialog.Title>{LABELS.title}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">
            Do you really want to remove all history entries? Your favourites stay.
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel} testID="clear-history-cancel">
            {LABELS.cancel}
          </Button>
          <Button onPress={onConfirm} testID="clear-history-confirm">
            {LABELS.clear}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
