/**
 * @fileoverview "Alarm time:" with the little bell, the title of the settings face
 * (buttonLabel2 in AlarmSettings.qml).
 */
import { Image, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, LABEL_FONT_SIZE, SETTINGS } from './geometry';
import { WAKEDO_IMAGES } from './images';

interface SettingsTitleProps {
  scale: number;
  style?: StyleProp<ViewStyle>;
}

/** The bell and "Alarm time:". Its top-left corner is the bell's left edge and the text's top. */
export function SettingsTitle({ scale, style }: SettingsTitleProps) {
  const { titleBell, titleText } = SETTINGS;
  return (
    <View style={[styles.row, style]}>
      <Image
        source={WAKEDO_IMAGES.bell.source}
        style={{
          width: titleBell.size * scale,
          height: titleBell.size * scale,
          marginTop: (titleBell.y - titleText.y) * scale,
        }}
      />
      <Text
        {...ART_TEXT_PROPS}
        accessibilityRole="header"
        style={[
          styles.title,
          {
            fontSize: LABEL_FONT_SIZE * scale,
            marginLeft: (titleText.x - titleBell.x - titleBell.size) * scale,
          },
        ]}
      >
        Alarm time:
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { color: WAKEDO_COLORS.label },
});
