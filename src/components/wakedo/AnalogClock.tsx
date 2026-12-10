/**
 * @fileoverview The alarm clock photo with springy hands (Clock2.qml). The red alarm hand only
 * shows while an alarm is set. Hands are painted in the QML order: second, hour, minute, alarm.
 *
 * Ported from EvilAlarm's qml/Clock2.qml: Olli Savolainen's Wakedo clock (2011, GPL-2.0-or-later),
 * built on the Qt clocks example, Copyright (C) 2011 Nokia Corporation and/or its subsidiary(-ies),
 * BSD licence (the full notice is in CREDITS.md).
 * SPDX-License-Identifier: GPL-2.0-or-later AND BSD-3-Clause
 */
import { Animated, Image, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import type { AlarmTime } from '@/types/alarm.types';
import { alarmAngle, HAND_SPRINGS, handAngles } from './clock-angles';
import { CLOCK, type HandSpec } from './geometry';
import { WAKEDO_IMAGES, type WakedoImage } from './images';
import { useSpringAngle } from './useSpringAngle';

export interface AnalogClockProps {
  now: Date;
  /** The alarm time, or null when no alarm is set (the alarm hand is hidden). */
  alarm: AlarmTime | null;
  /** 1 = the original 320 x 424. */
  scale?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface HandProps {
  image: WakedoImage;
  spec: HandSpec;
  rotate: Animated.AnimatedInterpolation<string>;
  scale: number;
  testID?: string;
}

/**
 * One hand. It sits in a square box centred on its pivot, so rotating the box (which turns about
 * its centre on every platform) turns the hand about the QML rotation origin.
 */
function Hand({ image, spec, rotate, scale, testID }: HandProps) {
  const side = 2 * image.height;
  const pivotX = spec.x + spec.originX;
  const pivotY = spec.y + spec.originY;
  const boxStyle = {
    left: (pivotX - side / 2) * scale,
    top: (pivotY - side / 2) * scale,
    width: side * scale,
    height: side * scale,
    transform: [{ rotate }],
  };
  const imageStyle = {
    left: (side / 2 - spec.originX) * scale,
    top: (side / 2 - spec.originY) * scale,
    width: image.width * scale,
    height: image.height * scale,
  };
  return (
    <Animated.View style={[styles.handBox, boxStyle]} pointerEvents="none" testID={testID}>
      <Image source={image.source} style={[styles.handImage, imageStyle]} />
    </Animated.View>
  );
}

export function AnalogClock({ now, alarm, scale = 1, style, testID }: AnalogClockProps) {
  const angles = handAngles(now);
  const second = useSpringAngle(angles.second, HAND_SPRINGS.second);
  const hour = useSpringAngle(angles.hour, HAND_SPRINGS.hour);
  const minute = useSpringAngle(angles.minute, HAND_SPRINGS.minute);
  // While hidden the alarm hand rests at 12, so switching the alarm on swings it out to its time.
  const alarmRotate = useSpringAngle(alarm === null ? 0 : alarmAngle(alarm), HAND_SPRINGS.alarm);

  const sizeStyle = { width: CLOCK.width * scale, height: CLOCK.height * scale };
  return (
    <View
      style={[sizeStyle, style]}
      pointerEvents="none"
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Image source={WAKEDO_IMAGES.clockFace.source} style={[styles.face, sizeStyle]} />
      <Hand image={WAKEDO_IMAGES.secondHand} spec={CLOCK.second} rotate={second} scale={scale} />
      <Hand image={WAKEDO_IMAGES.hourHand} spec={CLOCK.hour} rotate={hour} scale={scale} />
      <Hand image={WAKEDO_IMAGES.minuteHand} spec={CLOCK.minute} rotate={minute} scale={scale} />
      {alarm !== null && (
        <Hand
          image={WAKEDO_IMAGES.alarmHand}
          spec={CLOCK.alarm}
          rotate={alarmRotate}
          scale={scale}
          testID="clock-alarm-hand"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', left: 0, top: 0 },
  handBox: { position: 'absolute' },
  handImage: { position: 'absolute' },
});
