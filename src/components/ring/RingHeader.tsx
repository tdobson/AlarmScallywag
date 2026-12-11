/**
 * @fileoverview The top of the Ring screen, like the label of the alarm dialogs: the time, the
 * label of the alarm that rings (new), what is happening, how long is left, and the Snooze (and,
 * where it belongs up here, Stop) buttons.
 *
 * Ported from EvilAlarm's src/modules/alarm.cpp, Copyright (C) 2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { SnoozeButtonState } from '@/core/alarm/session';
import { formatClock } from '@/core/alarm/time';

/** Paper buttons wrap their label in their own Text. */
export const STOP_LABEL = 'Stop alarm';

export interface RingHeaderProps {
  now: number;
  /** The label of the alarm that rings; '' for none. */
  label: string;
  title: string;
  remaining: string;
  test: boolean;
  /** Shown under the countdown, for example when the alarm gave up. */
  note?: string;
  snooze: SnoozeButtonState;
  showStop: boolean;
  onSnooze: () => void;
  onStop: () => void;
}

export function RingHeader(props: RingHeaderProps) {
  const { now, label, title, remaining, test, note, snooze, showStop } = props;
  return (
    <View style={styles.header}>
      <Text style={styles.time} testID="ring-time" accessibilityRole="header">
        {formatClock(new Date(now))}
      </Text>
      {label !== '' && (
        <Text variant="headlineMedium" style={styles.label} testID="ring-label" numberOfLines={2}>
          {label}
        </Text>
      )}
      <View style={styles.titleRow}>
        <Text variant="headlineSmall" style={styles.title} testID="ring-title">
          {title}
        </Text>
        {test && (
          <View style={styles.tag} testID="ring-test-tag">
            <Text style={styles.tagText}>Test</Text>
          </View>
        )}
      </View>
      {remaining !== '' && (
        <Text variant="titleMedium" style={styles.remaining} testID="ring-remaining">
          {remaining}
        </Text>
      )}
      {note !== undefined && (
        <Text variant="bodyLarge" style={styles.note} testID="ring-note">
          {note}
        </Text>
      )}
      <View style={styles.buttons}>
        {snooze.visible && (
          <Button
            mode="contained-tonal"
            icon="alarm-snooze"
            onPress={props.onSnooze}
            disabled={!snooze.enabled}
            testID="ring-snooze"
            style={styles.button}
          >
            {snooze.label}
          </Button>
        )}
        {showStop && (
          <Button
            mode="contained"
            icon="alarm-off"
            onPress={props.onStop}
            testID="ring-stop"
            style={styles.button}
          >
            {STOP_LABEL}
          </Button>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, gap: 4 },
  time: {
    color: WAKEDO_COLORS.timeText,
    fontSize: 72,
    lineHeight: 84,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },
  label: { color: WAKEDO_COLORS.timeText, textAlign: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: WAKEDO_COLORS.alarmText },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: WAKEDO_COLORS.accent,
  },
  tagText: { color: '#1c1d00', fontWeight: 'bold', fontSize: 14 },
  remaining: { color: WAKEDO_COLORS.label, fontVariant: ['tabular-nums'] },
  note: { color: WAKEDO_COLORS.alarmRed, textAlign: 'center', marginTop: 4 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
  },
  button: { minWidth: 150 },
});
