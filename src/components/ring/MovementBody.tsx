/**
 * @fileoverview The Movement alarm: what to do, and a live bar of how much the phone is moving
 * against the threshold that counts as movement. Without a motion sensor it says so and offers
 * Stop, as the alarm could otherwise never be quietened.
 *
 * Ported from EvilAlarm's src/modules/alarm_movement.cpp, Copyright (C) 2010 Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { AlarmMotion } from '@/hooks/useAlarmSensors';
import type { SessionPhase } from '@/types/alarm.types';
import { BigStopButton } from './BigStopButton';

export interface MovementBodyProps {
  phase: SessionPhase;
  motion: AlarmMotion;
  /** settings.movementThreshold, milli-g. */
  threshold: number;
  chargerStops: boolean;
  showStop: boolean;
  onStop: () => void;
}

/** The bar spans twice the threshold, so the threshold mark sits in the middle. */
export function meterFraction(level: number, threshold: number): number {
  if (threshold <= 0) {
    return level > 0 ? 1 : 0;
  }
  return Math.min(1, Math.max(0, level / (2 * threshold)));
}

interface MeterProps {
  level: number;
  threshold: number;
}

export function MovementMeter({ level, threshold }: MeterProps) {
  const moving = level > threshold;
  const fill = { width: `${meterFraction(level, threshold) * 100}%` as const };
  return (
    <View style={styles.meter} testID="ring-movement-meter">
      <View style={styles.meterLabels}>
        <Text style={styles.meterLabel}>Movement</Text>
        <Text style={styles.meterLabel} testID="ring-movement-level">
          {level} / {threshold}
        </Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 2 * threshold, now: Math.min(level, 2 * threshold) }}
      >
        <View style={[styles.fill, fill, moving && styles.fillMoving]} />
        <View style={styles.mark} />
      </View>
    </View>
  );
}

function NoSensor({ showStop, onStop }: Pick<MovementBodyProps, 'showStop' | 'onStop'>) {
  return (
    <View style={styles.body} testID="ring-movement-unavailable">
      <Text variant="headlineSmall" style={styles.heading}>
        No motion sensor
      </Text>
      <Text variant="bodyLarge" style={styles.text}>
        This device cannot tell when it is moved, so moving it will not quieten the alarm. Use Stop
        instead.
      </Text>
      {showStop && <BigStopButton onPress={onStop} />}
    </View>
  );
}

export function MovementBody(props: MovementBodyProps) {
  const { phase, motion, threshold, chargerStops } = props;
  if (motion.available === false) {
    return <NoSensor showStop={props.showStop} onStop={props.onStop} />;
  }
  if (phase === 'snoozing') {
    return (
      <View style={styles.body} testID="ring-movement">
        <Text variant="bodyLarge" style={styles.text}>
          Snoozing. The alarm rings again when the snooze is over.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.body} testID="ring-movement">
      <Text variant="displaySmall" style={styles.heading}>
        Keep moving!
      </Text>
      <Text variant="bodyLarge" style={styles.text}>
        Moving the phone quietens the alarm. Keep still and it gets loud again.
        {chargerStops ? ' Plugging in the charger turns it off.' : ''}
      </Text>
      <MovementMeter level={motion.level} threshold={threshold} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', padding: 24, gap: 20 },
  heading: { color: WAKEDO_COLORS.accent, textAlign: 'center', fontWeight: 'bold' },
  text: { color: WAKEDO_COLORS.alarmText, textAlign: 'center' },
  meter: { alignSelf: 'stretch', gap: 8 },
  meterLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  meterLabel: { color: WAKEDO_COLORS.label, fontVariant: ['tabular-nums'] },
  track: {
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: WAKEDO_COLORS.surface,
    borderWidth: 1,
    borderColor: WAKEDO_COLORS.surfaceTop,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: WAKEDO_COLORS.dimText,
  },
  fillMoving: { backgroundColor: WAKEDO_COLORS.accent },
  mark: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 2,
    marginLeft: -1,
    backgroundColor: WAKEDO_COLORS.alarmRed,
  },
});
