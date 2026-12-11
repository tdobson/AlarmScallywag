/**
 * @fileoverview The big header above the alarm list, as in Samsung's alarm tab: "Alarm in 7
 * hours 12 minutes" with the day and time it rings underneath, or "All alarms are off".
 */
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import type { NextAlarmText } from './list-text';

export interface NextAlarmHeaderProps {
  text: NextAlarmText;
}

export function NextAlarmHeader({ text }: NextAlarmHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.header} testID="next-alarm">
      <Text
        variant="headlineMedium"
        style={styles.title}
        accessibilityRole="header"
        testID="next-alarm-title"
      >
        {text.title}
      </Text>
      {text.subtitle === null ? null : (
        <Text
          variant="titleMedium"
          style={[styles.subtitle, { color: colors.onSurfaceVariant }]}
          testID="next-alarm-when"
        >
          {text.subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 168,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center' },
});
