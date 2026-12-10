/**
 * @fileoverview The Alarm on/off row of the setup page, drawn as a List.Item like the rows under
 * it (icon gutter, title and description sizes), with the Switch on the right. As SwitchRow does,
 * the whole row is the switch for screen readers and the keyboard; the Switch only shows it.
 */
import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { List, Switch } from 'react-native-paper';
import { A11yHidden } from '@/components/ui/A11yHidden';

export interface AlarmSwitchItemProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** The line under "Alarm" (the time left), if any. */
  description?: ReactNode;
  testID?: string;
}

interface ListSideProps {
  color: string;
  style?: StyleProp<ViewStyle>;
}

export function AlarmSwitchItem({
  value,
  onValueChange,
  description,
  testID,
}: AlarmSwitchItemProps) {
  // The side style (margins, centring) goes on a wrapper: A11yHidden's own View takes none.
  const right = ({ style }: ListSideProps) => (
    <View style={style}>
      <A11yHidden>
        <Switch
          value={value}
          onValueChange={onValueChange}
          testID={testID === undefined ? undefined : `${testID}-switch`}
        />
      </A11yHidden>
    </View>
  );
  return (
    <List.Item
      title="Alarm"
      description={description}
      left={({ color, style }: ListSideProps) => (
        <List.Icon color={color} style={style} icon={value ? 'alarm' : 'alarm-off'} />
      )}
      right={right}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      testID={testID}
    />
  );
}
