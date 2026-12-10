/**
 * @fileoverview The grey links along the bottom of the settings face: "Previous alarms >" and
 * "<Type> alarm >" (the MouseAreas in AlarmSettings.qml).
 */
import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, raisedShadow, SETTINGS } from './geometry';

interface SettingsLinkProps {
  scale: number;
  style?: StyleProp<ViewStyle>;
  label: string;
  onPress: () => void;
  testID?: string;
}

/** The arrow drawn after a link, left out of its spoken name ("greater than"). */
const ARROW = /\s*>$/;

/** "Previous alarms >" and "<Type> alarm >": raised grey text, vertically centred. */
export function SettingsLink({ label, onPress, scale, style, testID }: SettingsLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label.replace(ARROW, '')}
      testID={testID}
      style={[styles.link, style]}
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
