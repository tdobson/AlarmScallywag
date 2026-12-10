/**
 * @fileoverview Wakedo.qml's Flipable: the clock face on the front, the alarm settings on the
 * back, turned about the vertical axis. The angle goes negative (0 to -180 degrees) so the
 * page turns towards you, as in the original. The hidden face is also faded out at the halfway
 * point and stops taking touches, so it works even where backfaceVisibility is not honoured.
 */
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import { USE_NATIVE_DRIVER } from './geometry';

export interface FlipCardProps {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  /** Length of the turn. 0 flips instantly (the QML had no transition). */
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const PERSPECTIVE = 1600;
/** Just past the halfway point, so the two faces never show at once. */
const HALF = 0.5;
const JUST_PAST_HALF = 0.5001;

export function FlipCard({ flipped, front, back, durationMs = 550, style, testID }: FlipCardProps) {
  const progress = useRef(new Animated.Value(flipped ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: flipped ? 1 : 0,
      duration: durationMs,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [flipped, durationMs, progress]);

  const faces = useMemo(() => {
    const frontStyle = {
      opacity: progress.interpolate({
        inputRange: [0, HALF, JUST_PAST_HALF, 1],
        outputRange: [1, 1, 0, 0],
      }),
      transform: [
        { perspective: PERSPECTIVE },
        { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-180deg'] }) },
      ],
    };
    const backStyle = {
      opacity: progress.interpolate({
        inputRange: [0, HALF, JUST_PAST_HALF, 1],
        outputRange: [0, 0, 1, 1],
      }),
      transform: [
        { perspective: PERSPECTIVE },
        { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] }) },
      ],
    };
    return { frontStyle, backStyle };
  }, [progress]);

  return (
    <Animated.View style={[styles.card, style]} testID={testID}>
      <Animated.View
        style={[styles.face, faces.frontStyle]}
        pointerEvents={flipped ? 'none' : 'auto'}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={flipped}
        testID={testID === undefined ? undefined : `${testID}-front`}
      >
        {front}
      </Animated.View>
      <Animated.View
        style={[styles.face, faces.backStyle]}
        pointerEvents={flipped ? 'auto' : 'none'}
        importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!flipped}
        testID={testID === undefined ? undefined : `${testID}-back`}
      >
        {back}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  face: {
    ...StyleSheet.absoluteFill,
    backfaceVisibility: 'hidden',
  },
});
