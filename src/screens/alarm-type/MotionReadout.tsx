/**
 * @fileoverview "Current value: 37" under the movement threshold, orange when it is over the
 * threshold (the original used #ff8000), so you can try out how hard you have to move the phone.
 */
import { StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import type { MotionReading } from './use-motion-reading';

export interface MotionReadoutProps {
  reading: MotionReading;
  threshold: number;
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

export function MotionReadout({ reading, threshold }: MotionReadoutProps) {
  const theme = useTheme();
  const over = reading.value !== null && reading.value > threshold;
  return (
    <Text
      variant="bodyMedium"
      style={[styles.text, { color: over ? OVER_THRESHOLD : theme.colors.onSurfaceVariant }]}
      accessibilityLiveRegion="polite"
      testID="motion-readout"
    >
      {readoutText(reading)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { paddingHorizontal: 16, paddingBottom: 8 },
});
