/**
 * @fileoverview The large Stop button of the Normal alarm (and of a Movement alarm on a phone
 * that cannot sense movement): easy to hit while half asleep.
 *
 * Ported from EvilAlarm's src/modules/alarm_normal.cpp, Copyright (C) 2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';
import { STOP_LABEL } from './RingHeader';

export interface BigStopButtonProps {
  onPress: () => void;
}

export function BigStopButton({ onPress }: BigStopButtonProps) {
  return (
    <View style={styles.wrap}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', alignItems: 'center', paddingHorizontal: 24 },
  // Full width on a phone, but not a bar across a desktop window.
  button: { width: '100%', maxWidth: 480, borderRadius: 24 },
  content: { height: 120 },
  label: { fontSize: 30, lineHeight: 36, fontWeight: 'bold' },
});
