/**
 * @fileoverview The alarm time in large type: "07:30", or "7:30" with a small "AM" on a 12 hour
 * phone. Dimmed while the alarm is off, as in the system clock app.
 */
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import type { AlarmTime } from '@/types/alarm.types';
import { formatAlarmTime } from './time-format';

export interface BigTimeProps {
  time: AlarmTime;
  uses24Hour: boolean;
  dimmed?: boolean;
}

export function BigTime({ time, uses24Hour, dimmed = false }: BigTimeProps) {
  const theme = useTheme();
  const { time: text, period } = formatAlarmTime(time, uses24Hour);
  const color = dimmed ? theme.colors.onSurfaceVariant : theme.colors.onSurface;
  return (
    <View style={styles.row}>
      <Text variant="displayLarge" style={[styles.time, { color }]} testID="alarm-time-text">
        {text}
      </Text>
      {period === null ? null : (
        <Text variant="headlineSmall" style={[styles.period, { color }]}>
          {period}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  time: { fontVariant: ['tabular-nums'] },
  period: { fontVariant: ['tabular-nums'] },
});
