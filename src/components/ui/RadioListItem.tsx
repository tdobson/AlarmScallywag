/**
 * @fileoverview One choice of a few: a Paper List.Item with a RadioButton at its start. The whole
 * row is the radio for screen readers and the keyboard (with its state, also as aria-checked for
 * the web, where react-native-web drops accessibilityState); the circle only shows it.
 */
import { StyleSheet } from 'react-native';
import { RadioButton } from 'react-native-paper';
import { A11yHidden } from './A11yHidden';
import { ListItem } from './ListItem';
import type { ListSideProps } from './list-icon';

export interface RadioListItemProps {
  title: string;
  description?: string;
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function RadioListItem({
  title,
  description,
  checked,
  onPress,
  disabled = false,
  testID,
}: RadioListItemProps) {
  const left = ({ style }: ListSideProps) => (
    <A11yHidden style={[style, styles.radio]}>
      <RadioButton.Android
        value={testID ?? title}
        status={checked ? 'checked' : 'unchecked'}
        onPress={onPress}
        disabled={disabled}
        testID={testID === undefined ? undefined : `${testID}-radio`}
      />
    </A11yHidden>
  );
  return (
    <ListItem
      title={title}
      description={description}
      left={left}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  // The radio's own padding is wider than an icon's, so it moves left to line up its circle and
  // its title with the icons and titles of the rows around it.
  radio: { marginLeft: 6 },
});
