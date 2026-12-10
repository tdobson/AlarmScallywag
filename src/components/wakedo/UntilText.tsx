/**
 * @fileoverview "Until alarm:" and the time left (untilAlarm in AlarmSettings.qml).
 */
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, SETTINGS } from './geometry';

export function untilAlarmLabel(untilText: string): string {
  return `Until alarm:\n${untilText}`;
}

interface UntilTextProps {
  scale: number;
  style?: StyleProp<ViewStyle>;
  alarmOn: boolean;
  untilText: string | null;
}

/** "Until alarm:" and the time left, only while the alarm is on (empty otherwise, as in the QML). */
export function UntilText({ alarmOn, untilText, scale, style }: UntilTextProps) {
  return (
    <View style={style}>
      {alarmOn && untilText !== null && untilText !== '' && (
        <Text
          {...ART_TEXT_PROPS}
          accessibilityLiveRegion="polite"
          testID="until-alarm"
          style={[styles.until, { fontSize: SETTINGS.until.fontSize * scale }]}
        >
          {untilAlarmLabel(untilText)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  until: { color: WAKEDO_COLORS.dimText },
});
