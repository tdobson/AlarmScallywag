/**
 * @fileoverview A setting that is on or off: a Paper List.Item with a Switch at its end. Tapping
 * anywhere on the row toggles it. The row is the switch for screen readers and the keyboard
 * (with its state, also as aria-checked for the web); the Switch drawn in it only shows it.
 */
import { Switch } from 'react-native-paper';
import { A11yHidden } from './A11yHidden';
import { ListItem } from './ListItem';
import { type ListSideProps, listIcon } from './list-icon';

export interface SwitchListItemProps {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** A Material Community Icons name for the start of the row. */
  icon?: string;
  disabled?: boolean;
  testID?: string;
}

export function SwitchListItem({
  title,
  description,
  value,
  onValueChange,
  icon,
  disabled = false,
  testID,
}: SwitchListItemProps) {
  const right = ({ style }: ListSideProps) => (
    <A11yHidden style={style}>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        testID={testID === undefined ? undefined : `${testID}-switch`}
      />
    </A11yHidden>
  );
  return (
    <ListItem
      title={title}
      description={description}
      left={icon === undefined ? undefined : listIcon(icon)}
      right={right}
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      aria-disabled={disabled}
      testID={testID}
    />
  );
}
