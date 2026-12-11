/**
 * @fileoverview Cancel and Save at the foot of the alarm editor, as in Samsung's clock app. Save
 * keeps the changes and switches the alarm on; Cancel (like the back arrow and Android's back
 * button) leaves without saving.
 */
import { StyleSheet, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface EditorActionsProps {
  onCancel: () => void;
  onSave: () => void;
}

/** Paper wraps these in its own Text. */
const LABELS = { cancel: 'Cancel', save: 'Save' } as const;
const MAX_WIDTH = 640;

export function EditorActions({ onCancel, onSave }: EditorActionsProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.elevation.level2,
          paddingBottom: 12 + insets.bottom,
          paddingLeft: 16 + insets.left,
          paddingRight: 16 + insets.right,
        },
      ]}
    >
      <View style={styles.buttons}>
        <Button
          mode="text"
          onPress={onCancel}
          style={styles.button}
          contentStyle={styles.content}
          testID="editor-cancel"
        >
          {LABELS.cancel}
        </Button>
        <Button
          mode="contained"
          onPress={onSave}
          style={styles.button}
          contentStyle={styles.content}
          testID="editor-save"
        >
          {LABELS.save}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: 12 },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  button: { flex: 1 },
  content: { height: 48 },
});
