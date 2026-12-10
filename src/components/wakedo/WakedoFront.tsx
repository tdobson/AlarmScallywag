/**
 * @fileoverview The front of the Wakedo card (TimeDisplay.qml): the clock, the digital time,
 * the alarm line and the bell corner. Tapping anywhere flips the card, as in the original.
 * Wide containers get the original layout scaled to fit; tall ones stack the clock over the text.
 *
 * Ported from EvilAlarm's qml/TimeDisplay.qml (the Wakedo interface), Copyright (C) 2011 Olli
 * Savolainen, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { AlarmTime } from '@/types/alarm.types';
import { AnalogClock } from './AnalogClock';
import { CLOCK, CORNER, TIME_TEXT } from './geometry';
import { WAKEDO_IMAGES } from './images';
import { FRONT_PORTRAIT, fitArtboard, frontPortraitMetrics, layoutMode, type Size } from './layout';
import { PageCorner } from './PageCorner';
import { TimeText } from './TimeText';
import { useContainerSize } from './useContainerSize';

export interface WakedoFrontProps {
  now: Date;
  /** The alarm time when an alarm is set, else null ("No alarm"). */
  alarm: AlarmTime | null;
  /** Show the settings (the back). */
  onFlip: () => void;
  testID?: string;
}

interface FaceProps extends Omit<WakedoFrontProps, 'testID'> {
  size: Size;
}

function LandscapeFront({ now, alarm, onFlip, size }: FaceProps) {
  const fit = fitArtboard(size);
  const s = fit.scale;
  return (
    <View
      style={[
        styles.artboard,
        { left: fit.left, top: fit.top, width: fit.width, height: fit.height },
      ]}
    >
      <Image source={WAKEDO_IMAGES.plainBg.source} style={styles.fill} />
      <AnalogClock
        now={now}
        alarm={alarm}
        scale={s}
        style={[styles.absolute, { left: CLOCK.x * s, top: CLOCK.y * s }]}
      />
      <TimeText
        now={now}
        alarm={alarm}
        scale={s}
        style={[styles.absolute, { left: TIME_TEXT.x * s, top: TIME_TEXT.y * s }]}
      />
      <PageCorner onPress={onFlip} scale={s} style={styles.corner} />
    </View>
  );
}

function PortraitFront({ now, alarm, onFlip, size }: FaceProps) {
  const metrics = frontPortraitMetrics(size);
  const clearance = CORNER.height * metrics.cornerScale * FRONT_PORTRAIT.cornerClearance;
  return (
    <View style={styles.fill}>
      <Image source={WAKEDO_IMAGES.plainBg.source} style={styles.fill} resizeMode="stretch" />
      <View
        style={[
          styles.stack,
          {
            paddingTop: FRONT_PORTRAIT.margin,
            paddingHorizontal: FRONT_PORTRAIT.margin,
            paddingBottom: FRONT_PORTRAIT.margin + clearance,
          },
        ]}
      >
        <AnalogClock now={now} alarm={alarm} scale={metrics.clockScale} />
        <TimeText now={now} alarm={alarm} scale={metrics.textScale} align="center" />
      </View>
      <PageCorner onPress={onFlip} scale={metrics.cornerScale} style={styles.corner} />
    </View>
  );
}

export function WakedoFront({ now, alarm, onFlip, testID }: WakedoFrontProps) {
  const { size, onLayout } = useContainerSize();
  const Face = layoutMode(size) === 'landscape' ? LandscapeFront : PortraitFront;
  return (
    <Pressable
      style={styles.root}
      onLayout={onLayout}
      onPress={onFlip}
      accessible={false}
      // Not a Tab stop of its own: the bell button flips the card for keyboards.
      tabIndex={-1}
      testID={testID}
    >
      <Face now={now} alarm={alarm} onFlip={onFlip} size={size} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: WAKEDO_COLORS.background, overflow: 'hidden' },
  artboard: { position: 'absolute', overflow: 'hidden' },
  absolute: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  stack: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 0, bottom: 0 },
});
