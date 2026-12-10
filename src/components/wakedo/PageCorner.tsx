/**
 * @fileoverview The curled page corner with the bell in the bottom right of the clock
 * (TimeDisplayCorner.qml): it turns the card over to the alarm settings. The original's back had
 * an "Ok!" corner (AlarmSettingsCorner.qml); the settings page here has a back arrow instead.
 *
 * Ported from EvilAlarm's qml/TimeDisplayCorner.qml (the Wakedo interface), Copyright (C) 2011 Olli
 * Savolainen, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Image, Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import { CORNER } from './geometry';
import { WAKEDO_IMAGES } from './images';

export interface PageCornerProps {
  onPress: () => void;
  scale?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export function PageCorner({
  onPress,
  scale = 1,
  style,
  testID,
  accessibilityLabel = 'Alarm settings',
}: PageCornerProps) {
  const bell = WAKEDO_IMAGES.bell;
  return (
    <Pressable
      onPress={onPress}
      style={[{ width: CORNER.width * scale, height: CORNER.height * scale }, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Image source={WAKEDO_IMAGES.pageCorner.source} style={styles.fill} />
      <Image
        source={bell.source}
        style={[
          styles.absolute,
          {
            left: CORNER.bell.x * scale,
            top: CORNER.bell.y * scale,
            width: bell.width * scale,
            height: bell.height * scale,
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  absolute: { position: 'absolute' },
});
