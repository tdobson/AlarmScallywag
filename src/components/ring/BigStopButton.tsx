/**
 * @fileoverview The large Stop button of the Normal alarm (and of a Movement alarm on a phone
 * that cannot sense movement): easy to hit while half asleep.
 */
import { StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';
import { STOP_LABEL } from './RingHeader';

export interface BigStopButtonProps {
  onPress: () => void;
}

export function BigStopButton({ onPress }: BigStopButtonProps) {
  return (
    <Button
      mode="contained"
      icon="alarm-off"
      onPress={onPress}
      testID="ring-stop"
      style={styles.button}
      contentStyle={styles.content}
      labelStyle={styles.label}
      buttonColor={WAKEDO_COLORS.alarmRed}
      textColor="#2a0505"
    >
      {STOP_LABEL}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'stretch', marginHorizontal: 24, borderRadius: 24 },
  content: { height: 120 },
  label: { fontSize: 30, lineHeight: 36, fontWeight: 'bold' },
});
