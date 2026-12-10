/**
 * @fileoverview The curled page corner in the bottom right that flips the card over:
 * TimeDisplayCorner.qml (with the bell) on the front, AlarmSettingsCorner.qml ("Ok!") on the back.
 */
import { Image, Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import { ART_TEXT_PROPS, CORNER } from './geometry';
import { WAKEDO_IMAGES } from './images';

export type PageCornerVariant = 'bell' | 'ok';

export interface PageCornerProps {
  variant: PageCornerVariant;
  onPress: () => void;
  scale?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

const DEFAULT_LABELS: Record<PageCornerVariant, string> = {
  bell: 'Alarm settings',
  ok: 'Ok',
};

export function PageCorner({
  variant,
  onPress,
  scale = 1,
  style,
  testID,
  accessibilityLabel,
}: PageCornerProps) {
  const bell = WAKEDO_IMAGES.bell;
  return (
    <Pressable
      onPress={onPress}
      style={[{ width: CORNER.width * scale, height: CORNER.height * scale }, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? DEFAULT_LABELS[variant]}
      testID={testID}
    >
      <Image source={WAKEDO_IMAGES.pageCorner.source} style={styles.fill} />
      {variant === 'bell' ? (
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
      ) : (
        <Text
          {...ART_TEXT_PROPS}
          style={[
            styles.ok,
            {
              right: CORNER.ok.right * scale,
              bottom: CORNER.ok.bottom * scale,
              fontSize: CORNER.ok.fontSize * scale,
            },
          ]}
        >
          Ok!
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  absolute: { position: 'absolute' },
  ok: { position: 'absolute', color: WAKEDO_COLORS.label },
});
