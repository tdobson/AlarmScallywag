/**
 * @fileoverview A setting that is on or off. Tapping anywhere on the row toggles it. The row is
 * the switch for screen readers and the keyboard; the Switch drawn in it only shows the state.
 */
import { Switch } from 'react-native-paper';
import { A11yHidden } from './A11yHidden';
import { SettingRow } from './SettingRow';

export interface SwitchRowProps {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}

export function SwitchRow({ title, description, value, onValueChange, testID }: SwitchRowProps) {
  return (
    <SettingRow
      title={title}
      description={description}
      onPress={() => onValueChange(!value)}
      checked={value}
      testID={testID}
    >
      <A11yHidden>
        <Switch
          value={value}
          onValueChange={onValueChange}
          testID={testID === undefined ? undefined : `${testID}-switch`}
        />
      </A11yHidden>
    </SettingRow>
  );
}
