/**
 * @fileoverview The grey links along the bottom of the settings face: "Previous alarms >" and
 * "<Type> alarm >" (the MouseAreas in AlarmSettings.qml).
 */
import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, raisedShadow, SETTINGS } from './geometry';

/**
 * Which way the touch target may grow past the link's box when that is under 44 px tall: 'up'
 * and 'down' for two links stacked one above the other (so they do not overlap), 'both' for
 * links side by side.
 */
export type SettingsLinkGrow = 'up' | 'down' | 'both';

interface SettingsLinkProps {
  scale: number;
  style?: StyleProp<ViewStyle>;
  label: string;
  onPress: () => void;
  grow?: SettingsLinkGrow;
  testID?: string;
}

/** The smallest comfortable touch target. */
export const MIN_TARGET = 44;

/** The arrow drawn after a link, left out of its spoken name ("greater than"). */
const ARROW = /\s*>$/;

function offset(value: ViewStyle['top']): number {
  return typeof value === 'number' ? value : 0;
}

/**
 * A taller box for a link under 44 px tall, with padding that keeps the text exactly where it
 * was: the box starts higher (an absolute `top`, or a negative margin in a column) and the
 * margins take the extra height back out of the layout, so nothing around it moves either.
 */
export function targetStyle(style: StyleProp<ViewStyle>, grow: SettingsLinkGrow): ViewStyle | null {
  const flat = StyleSheet.flatten(style) ?? {};
  if (typeof flat.height !== 'number' || flat.height >= MIN_TARGET) {
    return null;
  }
  const extra = MIN_TARGET - flat.height;
  const above = grow === 'down' ? 0 : grow === 'up' ? extra : extra / 2;
  const below = extra - above;
  const padded: ViewStyle = { height: MIN_TARGET, paddingTop: above, paddingBottom: below };
  if (flat.position === 'absolute') {
    return { ...padded, top: offset(flat.top) - above };
  }
  return {
    ...padded,
    marginTop: offset(flat.marginTop) - above,
    marginBottom: offset(flat.marginBottom) - below,
  };
}

/** "Previous alarms >" and "<Type> alarm >": raised grey text, vertically centred. */
export function SettingsLink({
  label,
  onPress,
  scale,
  style,
  grow = 'both',
  testID,
}: SettingsLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label.replace(ARROW, '')}
      testID={testID}
      style={[styles.link, style, targetStyle(style, grow)]}
    >
      <Text
        {...ART_TEXT_PROPS}
        numberOfLines={1}
        style={[
          styles.linkText,
          { fontSize: SETTINGS.linkFontSize * scale },
          raisedShadow(WAKEDO_COLORS.dimTextRaised, scale),
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { justifyContent: 'center' },
  linkText: { color: WAKEDO_COLORS.dimText },
});
