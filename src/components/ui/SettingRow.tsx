/**
 * @fileoverview One setting: a title, an optional line of explanation, and its control. Narrow
 * screens put the control under the text so long labels keep their room (a switch is narrow and
 * stays beside it). A row with `checked` is a switch: the row carries the role and the state.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

export interface SettingRowProps {
  title: string;
  description?: ReactNode;
  /** The control: a NumberStepper, a Switch, a Button. */
  children?: ReactNode;
  /** Makes the whole row pressable (a switch row toggles, a link row opens). */
  onPress?: () => void;
  disabled?: boolean;
  /** Makes the row a switch in this state (SwitchRow). */
  checked?: boolean;
  testID?: string;
}

/** Below this width the control goes under the text. */
const STACK_BELOW = 380;

export function SettingRow({
  title,
  description,
  children,
  onPress,
  disabled = false,
  checked,
  testID,
}: SettingRowProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isSwitch = checked !== undefined;
  const stacked = width < STACK_BELOW && !isSwitch;
  const content = (
    <>
      <View style={styles.text}>
        <Text variant="bodyLarge" style={disabled ? styles.disabled : undefined}>
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {description}
          </Text>
        ) : null}
      </View>
      {children ? (
        <View style={stacked ? styles.controlStacked : styles.control}>{children}</View>
      ) : null}
    </>
  );
  const rowStyle = [styles.row, stacked ? styles.stacked : null];
  if (onPress === undefined) {
    return (
      <View style={rowStyle} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      style={({ pressed }) => [
        rowStyle,
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityState={{ disabled, checked }}
      aria-checked={checked}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
    minHeight: 56,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
  text: { flexShrink: 1, flexGrow: 1, gap: 2 },
  control: { flexShrink: 0 },
  controlStacked: { alignSelf: 'flex-end' },
  disabled: { opacity: 0.5 },
});
