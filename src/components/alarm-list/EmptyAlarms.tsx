/**
 * @fileoverview What the alarm list shows when there are no alarms at all.
 */
import { StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

export function EmptyAlarms() {
  const { colors } = useTheme();
  return (
    <View style={styles.root} testID="alarms-empty">
      <Icon source="alarm-plus" size={48} color={colors.onSurfaceVariant} />
      <Text variant="bodyLarge" style={[styles.text, { color: colors.onSurfaceVariant }]}>
        Add one with the + button.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 32 },
  text: { textAlign: 'center' },
});
