/**
 * @fileoverview The Material dialog of a numeric setting: what the setting does, a number field
 * between minus and plus buttons, the allowed range under it (or, in red, what to type instead),
 * and Cancel and OK. OK, or Done on the keyboard, saves the number; OK stays off until the text is
 * a whole number in the range. Each time it opens it starts from the saved value. In a browser the
 * field has the focus when it opens, and Escape cancels.
 */
import { type ReactNode, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  Button,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import type { NumberRange } from '@/constants/defaults';
import { checkNumberInput, rangeText, stepFrom } from './number-input';
import { useDialogStyle } from './overlay-styles';
import { useEscapeOnWeb } from './useEscapeOnWeb';

export interface NumberDialogProps {
  visible: boolean;
  title: string;
  /** What the setting does, above the field. */
  help?: string;
  /** The field's label, the unit: "Minutes", "Points". */
  fieldLabel: string;
  value: number;
  range: NumberRange;
  /** More to show above the field, such as the live motion value. */
  children?: ReactNode;
  onCancel: () => void;
  onSave: (value: number) => void;
  testID: string;
}

/** Paper wraps these in its own Text. */
const LABELS = { cancel: 'Cancel', ok: 'OK' } as const;

interface StepButtonProps {
  direction: 1 | -1;
  text: string;
  range: NumberRange;
  saved: number;
  title: string;
  onStep: (text: string) => void;
  testID: string;
}

function StepButton({ direction, text, range, saved, title, onStep, testID }: StepButtonProps) {
  const next = String(stepFrom(text, direction, range, saved));
  const up = direction === 1;
  return (
    <IconButton
      icon={up ? 'plus' : 'minus'}
      mode="contained-tonal"
      size={24}
      style={styles.step}
      disabled={next === text.trim()}
      onPress={() => onStep(next)}
      accessibilityLabel={`${up ? 'Increase' : 'Decrease'} ${title.toLowerCase()}`}
      testID={`${testID}-${up ? 'plus' : 'minus'}`}
    />
  );
}

export function NumberDialog({
  visible,
  title,
  help,
  fieldLabel,
  value,
  range,
  children,
  onCancel,
  onSave,
  testID,
}: NumberDialogProps) {
  const dialogStyle = useDialogStyle();
  const { colors } = useTheme();
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (visible) {
      setText(String(value));
    }
  }, [visible, value]);
  useEscapeOnWeb(visible, onCancel);
  const check = checkNumberInput(text, range);
  const save = () => {
    if (check.value !== null) {
      onSave(check.value);
    }
  };
  const step = { text, range, saved: value, title, onStep: setText, testID };
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel} style={dialogStyle} testID={testID}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Content style={styles.content}>
          {help === undefined ? null : <Text variant="bodyMedium">{help}</Text>}
          {children}
          <View style={styles.field}>
            <StepButton direction={-1} {...step} />
            <TextInput
              mode="outlined"
              label={fieldLabel}
              value={text}
              onChangeText={setText}
              onSubmitEditing={save}
              keyboardType="number-pad"
              returnKeyType="done"
              selectTextOnFocus
              // A keyboard user types straight away; a phone keeps its keyboard down for the steps.
              autoFocus={Platform.OS === 'web'}
              maxLength={String(range.max).length + 1}
              error={check.error !== null}
              style={[styles.input, { backgroundColor: colors.elevation.level3 }]}
              accessibilityLabel={title}
              testID={`${testID}-input`}
            />
            <StepButton direction={1} {...step} />
          </View>
          <HelperText
            type={check.error === null ? 'info' : 'error'}
            visible
            padding="none"
            style={styles.hint}
            testID={`${testID}-hint`}
          >
            {check.error ?? rangeText(range)}
          </HelperText>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel} testID={`${testID}-cancel`}>
            {LABELS.cancel}
          </Button>
          <Button onPress={save} disabled={check.value === null} testID={`${testID}-ok`}>
            {LABELS.ok}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1 },
  // A 48 x 48 touch target.
  step: { margin: 0, width: 48, height: 48, borderRadius: 24 },
  // Lined up with the field, past the minus button, and up against it as Material has it.
  hint: { marginTop: -16, marginLeft: 56 },
});
