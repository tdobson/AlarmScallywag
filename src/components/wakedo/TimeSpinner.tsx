/**
 * @fileoverview A metal number wheel (Spinner.qml): spinner-bg.png with a wrapping column of
 * numbers 0..count-1, the selected one in the bright band. Drag it (it carries on and snaps),
 * tap the number above or below the centre, use the mouse wheel or arrow keys on the web, or
 * the increment/decrement accessibility actions. onChange fires once it has settled.
 */
import { useMemo, useRef } from 'react';
import {
  type AccessibilityActionInfo,
  Animated,
  Image,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, SPINNER } from './geometry';
import { WAKEDO_IMAGES } from './images';
import { wheelSlots } from './spinner-math';
import { useSpinnerWebInput } from './useSpinnerWebInput';
import { useSpinnerWheel, WHEEL_PAD } from './useSpinnerWheel';

export interface TimeSpinnerProps {
  /** Number of items, e.g. 24 for hours or 60 for minutes. */
  count: number;
  /** The selected item, 0..count-1. */
  value: number;
  /** Called with the new item once the wheel has come to rest on it. */
  onChange: (value: number) => void;
  /** True while the wheel is being dragged or is still turning. */
  onMovingChange?: (moving: boolean) => void;
  scale?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** What the wheel sets, for screen readers, e.g. "Alarm hour". */
  accessibilityLabel?: string;
}

const ACTIONS: AccessibilityActionInfo[] = [{ name: 'increment' }, { name: 'decrement' }];

export function TimeSpinner({
  count,
  value,
  onChange,
  onMovingChange,
  scale = 1,
  style,
  testID,
  accessibilityLabel,
}: TimeSpinnerProps) {
  const wheel = useSpinnerWheel({ count, value, onChange, onMovingChange, scale });
  const rootRef = useRef<View>(null);
  useSpinnerWebInput(rootRef, wheel.step);
  const slots = useMemo(() => wheelSlots(count, WHEEL_PAD), [count]);
  const slotStyle = { height: SPINNER.itemHeight * scale };
  const numberStyle = { fontSize: SPINNER.fontSize * scale };

  return (
    <View
      ref={rootRef}
      {...wheel.panHandlers}
      testID={testID}
      focusable
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={value}
      aria-valuetext={String(value)}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={wheel.onAccessibilityAction}
      style={[styles.root, { width: SPINNER.width * scale, height: SPINNER.height * scale }, style]}
    >
      <View pointerEvents="none" style={styles.fill}>
        <Image source={WAKEDO_IMAGES.spinnerBg.source} style={styles.fill} />
        <Animated.View style={[styles.strip, { transform: [{ translateY: wheel.translateY }] }]}>
          {slots.map((slot) => (
            <View key={slot.key} style={[styles.slot, slotStyle]}>
              <Text {...ART_TEXT_PROPS} style={[styles.number, numberStyle]}>
                {slot.label}
              </Text>
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  strip: { position: 'absolute', left: 0, right: 0, top: 0 },
  slot: { alignItems: 'center', justifyContent: 'center' },
  number: { color: WAKEDO_COLORS.spinnerText },
});
