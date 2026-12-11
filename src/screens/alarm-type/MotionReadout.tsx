/**
 * @fileoverview "Current value: 37" under the movement threshold (and in its dialog), orange when
 * it is over the threshold (the original used #ff8000), so you can try out how hard you have to
 * move the phone. Laid out like a list row, but it is only text.
 */
import { StyleSheet, View } from 'react-native';
import { List, Text, useTheme } from 'react-native-paper';
import type { MotionReading } from './use-motion-reading';

export interface MotionReadoutProps {
  reading: MotionReading;
  threshold: number;
  /** In a dialog: no icon and no row padding. */
  compact?: boolean;
  testID?: string;
}

const OVER_THRESHOLD = '#ff8000';

export function readoutText(reading: MotionReading): string {
  if (reading.available === null) {
    return 'Looking for the motion sensor...';
  }
  if (!reading.available) {
    return 'No motion sensor here, so the Movement alarm cannot hear you move.';
  }
  return reading.value === null
    ? 'Current value: move the phone to see it'
    : `Current value: ${reading.value}`;
}

export function MotionReadout({
  reading,
  threshold,
  compact = false,
  testID = 'motion-readout',
}: MotionReadoutProps) {
  const theme = useTheme();
  const over = reading.value !== null && reading.value > threshold;
  const color = over ? OVER_THRESHOLD : theme.colors.onSurfaceVariant;
  const text = (
    <Text
      variant="bodyMedium"
      style={[compact ? null : styles.text, { color }]}
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {readoutText(reading)}
    </Text>
  );
  if (compact) {
    return text;
  }
  return (
    <View style={styles.row}>
      <List.Icon icon="pulse" color={color} style={styles.icon} />
      {text}
    </View>
  );
}

const styles = StyleSheet.create({
  // The spacing of a List.Item with an icon, so the text lines up with the rows around it.
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingRight: 24 },
  icon: { marginLeft: 16, marginRight: 0 },
  text: { flexShrink: 1, paddingLeft: 16 },
});
