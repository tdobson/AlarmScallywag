/**
 * @fileoverview A setting that is on or off. Tapping anywhere on the row toggles it.
 */
import { Switch } from 'react-native-paper';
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
      testID={testID}
    >
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={title}
        testID={testID === undefined ? undefined : `${testID}-switch`}
      />
    </SettingRow>
  );
}
