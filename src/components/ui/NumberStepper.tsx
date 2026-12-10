/**
 * @fileoverview A whole-number field with minus and plus buttons, like the original's QSpinBox.
 * The number can also be typed: it is clamped into the range when editing ends, and anything that
 * is not a number puts the old value back. Screen readers get an adjustable control.
 */
import { useEffect, useState } from 'react';
import { type AccessibilityActionEvent, StyleSheet, TextInput, View } from 'react-native';
import { IconButton, Text, useTheme } from 'react-native-paper';
import { parseNumberInput, type StepperRange, stepValue } from './number-input';

export interface NumberStepperProps {
  value: number;
  range: StepperRange;
  onChange: (value: number) => void;
  /** Shown after the number, e.g. "min" or "%". */
  unit?: string;
  /** What the number is, for screen readers. */
  accessibilityLabel: string;
  testID?: string;
}

/** Room for the longest number in the range (a web input is about 20 characters wide by default). */
function inputWidth(range: StepperRange): number {
  const digits = Math.max(String(range.max).length, String(range.min).length);
  return 20 + digits * 11;
}

const ACTIONS = [{ name: 'increment' }, { name: 'decrement' }] as const;

export function NumberStepper({
  value,
  range,
  onChange,
  unit,
  accessibilityLabel,
  testID = 'stepper',
}: NumberStepperProps) {
  const theme = useTheme();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const change = (next: number) => {
    if (next !== value) {
      onChange(next);
    }
  };
  const commit = () => {
    const parsed = parseNumberInput(text, range);
    setText(String(parsed ?? value));
    if (parsed !== null) {
      change(parsed);
    }
  };
  const onAction = (event: AccessibilityActionEvent) => {
    change(stepValue(value, event.nativeEvent.actionName === 'increment' ? 1 : -1, range));
  };

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: range.min,
        max: range.max,
        now: value,
        text: unit ? `${value} ${unit}` : undefined,
      }}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={onAction}
      testID={testID}
    >
      <IconButton
        icon="minus"
        size={18}
        mode="contained-tonal"
        disabled={value <= range.min}
        onPress={() => change(stepValue(value, -1, range))}
        accessibilityLabel={`Less ${accessibilityLabel}`}
        testID={`${testID}-minus`}
      />
      <TextInput
        value={text}
        onChangeText={setText}
        onEndEditing={commit}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={String(range.max).length + 1}
        style={[
          styles.input,
          {
            width: inputWidth(range),
            color: theme.colors.onSurface,
            borderColor: theme.colors.outlineVariant,
          },
        ]}
        accessibilityLabel={accessibilityLabel}
        testID={`${testID}-input`}
      />
      {unit ? (
        <Text variant="bodyMedium" style={[styles.unit, { color: theme.colors.onSurfaceVariant }]}>
          {unit}
        </Text>
      ) : null}
      <IconButton
        icon="plus"
        size={18}
        mode="contained-tonal"
        disabled={value >= range.max}
        onPress={() => change(stepValue(value, 1, range))}
        accessibilityLabel={`More ${accessibilityLabel}`}
        testID={`${testID}-plus`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  input: {
    height: 36,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 6,
    fontSize: 16,
    textAlign: 'center',
  },
  unit: { marginLeft: 6 },
});
