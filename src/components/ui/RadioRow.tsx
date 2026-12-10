/**
 * @fileoverview One choice in a RadioButton.Group: the whole row is the radio (with its checked
 * state, also as aria-checked for the web), and the circle on the left only shows it.
 */
import { StyleSheet } from 'react-native';
import { List, RadioButton } from 'react-native-paper';
import { A11yHidden } from './A11yHidden';

export interface RadioRowProps {
  value: string;
  title: string;
  description?: string;
  /** Whether this row is the group's value. */
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function RadioRow({
  value,
  title,
  description,
  checked,
  onPress,
  disabled = false,
  testID,
}: RadioRowProps) {
  return (
    <List.Item
      title={title}
      description={description}
      descriptionNumberOfLines={4}
      onPress={onPress}
      disabled={disabled}
      titleStyle={disabled ? styles.disabled : undefined}
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      left={() => (
        <A11yHidden>
          <RadioButton.Android
            value={value}
            disabled={disabled}
            testID={testID === undefined ? undefined : `${testID}-radio`}
          />
        </A11yHidden>
      )}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.5 },
});
