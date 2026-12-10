/**
 * @fileoverview "Alarm:" and the metal-ball switch (AlarmSwitch.qml + Switch.qml). Tapping the
 * track or the ball toggles it; the ball can also be dragged and rolls to the nearer end.
 * Screen readers see one switch (the track); the ball is hidden from them.
 */
import { useCallback } from 'react';
import {
  Animated,
  Image,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, LABEL_FONT_SIZE, SWITCH } from './geometry';
import { WAKEDO_IMAGES } from './images';
import { useSwitchKnob } from './useSwitchKnob';

export interface AlarmSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  scale?: number;
  style?: StyleProp<ViewStyle>;
  /** Defaults to 'alarm-switch'. */
  testID?: string;
}

/** Room either side of the icon so "ON" can be centred under it. */
const ON_LABEL_SPREAD = 40;

function TrackLabels({ scale }: { scale: number }) {
  const icon = WAKEDO_IMAGES.wakedoIcon;
  const textSize = { fontSize: SWITCH.off.fontSize * scale };
  return (
    <>
      <Text
        {...ART_TEXT_PROPS}
        style={[
          styles.offText,
          textSize,
          { left: SWITCH.off.x * scale, top: SWITCH.off.y * scale },
        ]}
      >
        OFF
      </Text>
      <Image
        source={icon.source}
        style={[
          styles.absolute,
          {
            left: SWITCH.icon.x * scale,
            top: SWITCH.icon.y * scale,
            width: icon.width * scale,
            height: icon.height * scale,
          },
        ]}
      />
      <View
        style={[
          styles.onWrap,
          {
            left: (SWITCH.icon.x - ON_LABEL_SPREAD) * scale,
            width: (icon.width + 2 * ON_LABEL_SPREAD) * scale,
            top: SWITCH.onTop * scale,
          },
        ]}
      >
        <Text {...ART_TEXT_PROPS} style={[styles.onText, textSize]}>
          ON
        </Text>
      </View>
    </>
  );
}

export function AlarmSwitch({
  value,
  onValueChange,
  scale = 1,
  style,
  testID = 'alarm-switch',
}: AlarmSwitchProps) {
  const { translateX, panHandlers } = useSwitchKnob({ value, onValueChange, scale });
  const toggle = useCallback(() => onValueChange(!value), [onValueChange, value]);
  const { track, knob, label } = SWITCH;
  const ball = WAKEDO_IMAGES.metalBall;

  return (
    <View style={[{ width: SWITCH.width * scale, height: SWITCH.height * scale }, style]}>
      <Text
        {...ART_TEXT_PROPS}
        aria-hidden
        style={[
          styles.label,
          { left: label.x * scale, top: label.y * scale, fontSize: LABEL_FONT_SIZE * scale },
        ]}
      >
        Alarm:
      </Text>
      {/* The knob is a sibling of the pressable track, not a child: on the web a click that
          ends a knob tap or drag would otherwise bubble up and toggle the switch a second time. */}
      <View
        style={[
          styles.absolute,
          {
            left: track.x * scale,
            top: track.y * scale,
            width: track.width * scale,
            height: track.height * scale,
          },
        ]}
      >
        <Pressable
          testID={testID}
          onPress={toggle}
          accessibilityRole="switch"
          accessibilityLabel="Alarm"
          aria-checked={value}
          style={styles.fill}
        >
          <Image source={WAKEDO_IMAGES.switchBg.source} style={styles.fill} />
          <TrackLabels scale={scale} />
        </Pressable>
        <Animated.View
          {...panHandlers}
          testID={`${testID}-knob`}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[
            styles.absolute,
            {
              left: 0,
              top: knob.y * scale,
              width: ball.width * scale,
              height: ball.height * scale,
              transform: [{ translateX }],
            },
          ]}
        >
          <Image source={ball.source} style={styles.fill} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  label: { position: 'absolute', color: WAKEDO_COLORS.label },
  offText: { position: 'absolute', color: WAKEDO_COLORS.switchOff },
  onWrap: { position: 'absolute', alignItems: 'center' },
  onText: { color: WAKEDO_COLORS.switchOn },
});
