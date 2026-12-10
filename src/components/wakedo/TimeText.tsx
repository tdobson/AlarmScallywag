/**
 * @fileoverview The big digital time with "Alarm at 07:30" (and the Wakedo icon) or "No alarm"
 * under it: TimeText.qml, filled in by Wakedo.qml.
 *
 * Ported from EvilAlarm's qml/TimeText.qml and Wakedo.qml (the Wakedo interface), Copyright (C)
 * 2011 Olli Savolainen, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Image, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { formatClock, timeKey } from '@/core/alarm/time';
import type { AlarmTime } from '@/types/alarm.types';
import { ART_TEXT_PROPS, raisedShadow, TIME_TEXT } from './geometry';
import { WAKEDO_IMAGES } from './images';

export interface TimeTextProps {
  now: Date;
  alarm: AlarmTime | null;
  scale?: number;
  /** 'left' is the original layout beside the clock; 'center' is for the stacked portrait face. */
  align?: 'left' | 'center';
  style?: StyleProp<ViewStyle>;
}

export function alarmLabel(alarm: AlarmTime): string {
  return `Alarm at ${timeKey(alarm)}`;
}

function AlarmLine({
  alarm,
  scale,
  centered,
}: {
  alarm: AlarmTime;
  scale: number;
  centered: boolean;
}) {
  const row = TIME_TEXT.alarmRow;
  const icon = WAKEDO_IMAGES.wakedoIcon;
  return (
    <View
      style={[
        styles.line,
        {
          top: row.y * scale,
          height: row.height * scale,
          paddingLeft: centered ? 0 : row.x * scale,
        },
        centered && styles.centerLine,
      ]}
    >
      <Image
        source={icon.source}
        style={{ width: icon.width * scale, height: icon.height * scale }}
        accessibilityIgnoresInvertColors
      />
      <Text
        {...ART_TEXT_PROPS}
        style={[
          styles.alarmText,
          { fontSize: row.fontSize * scale, marginLeft: (row.textX - icon.width) * scale },
        ]}
        testID="clock-alarm-at"
      >
        {alarmLabel(alarm)}
      </Text>
    </View>
  );
}

export function TimeText({ now, alarm, scale = 1, align = 'left', style }: TimeTextProps) {
  const centered = align === 'center';
  const { time, noAlarm } = TIME_TEXT;
  return (
    <View style={[{ width: TIME_TEXT.width * scale, height: TIME_TEXT.height * scale }, style]}>
      <Text
        {...ART_TEXT_PROPS}
        style={[
          styles.time,
          { fontSize: time.fontSize * scale, paddingLeft: centered ? 0 : time.x * scale },
          raisedShadow(WAKEDO_COLORS.timeTextRaised, scale),
          centered && styles.centerText,
        ]}
        accessibilityRole="header"
        testID="clock-time"
      >
        {formatClock(now)}
      </Text>
      {alarm === null ? (
        <Text
          {...ART_TEXT_PROPS}
          style={[
            styles.noAlarm,
            {
              top: noAlarm.y * scale,
              fontSize: noAlarm.fontSize * scale,
              paddingLeft: centered ? 0 : noAlarm.x * scale,
            },
            centered && styles.centerText,
          ]}
          testID="clock-no-alarm"
        >
          No alarm
        </Text>
      ) : (
        <AlarmLine alarm={alarm} scale={scale} centered={centered} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  time: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    color: WAKEDO_COLORS.timeText,
  },
  noAlarm: {
    position: 'absolute',
    left: 0,
    right: 0,
    color: WAKEDO_COLORS.dimText,
  },
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerLine: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  alarmText: { color: WAKEDO_COLORS.alarmText },
});
