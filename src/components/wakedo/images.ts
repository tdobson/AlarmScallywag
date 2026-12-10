/**
 * @fileoverview The Wakedo art (pilpi's originals from legacy/maemo/qml) and their pixel sizes.
 *
 * Renamed to kebab-case on the way in:
 *   alarmHand.png -> alarm-hand.png, hour.png -> hour-hand.png, minute.png -> minute-hand.png,
 *   second.png -> second-hand.png, metalball2.png -> metal-ball.png,
 *   TimeDisplayCorner.png -> page-corner.png, Wakedo.png -> wakedo-icon.png.
 * clock-face.png is new: the clock photo cut out of time-display-bg.png (the 320 x 424 box of
 * Clock2.qml at x 30), with plain-bg.png as the clean plate for the alpha mask. Drawn over
 * plain-bg.png at (30, 0) it reproduces time-display-bg.png.
 */
import type { ImageSourcePropType } from 'react-native';

export interface WakedoImage {
  source: ImageSourcePropType;
  width: number;
  height: number;
}

export const WAKEDO_IMAGES = {
  plainBg: {
    source: require('../../../assets/images/wakedo/plain-bg.png'),
    width: 800,
    height: 424,
  },
  clockFace: {
    source: require('../../../assets/images/wakedo/clock-face.png'),
    width: 320,
    height: 424,
  },
  hourHand: {
    source: require('../../../assets/images/wakedo/hour-hand.png'),
    width: 10,
    height: 86,
  },
  minuteHand: {
    source: require('../../../assets/images/wakedo/minute-hand.png'),
    width: 8,
    height: 107,
  },
  secondHand: {
    source: require('../../../assets/images/wakedo/second-hand.png'),
    width: 5,
    height: 85,
  },
  alarmHand: {
    source: require('../../../assets/images/wakedo/alarm-hand.png'),
    width: 7,
    height: 85,
  },
  bell: { source: require('../../../assets/images/wakedo/bell.png'), width: 75, height: 72 },
  metalBall: {
    source: require('../../../assets/images/wakedo/metal-ball.png'),
    width: 127,
    height: 127,
  },
  spinnerBg: {
    source: require('../../../assets/images/wakedo/spinner-bg.png'),
    width: 240,
    height: 275,
  },
  switchBg: {
    source: require('../../../assets/images/wakedo/switch-background.png'),
    width: 247,
    height: 129,
  },
  pageCorner: {
    source: require('../../../assets/images/wakedo/page-corner.png'),
    width: 240,
    height: 150,
  },
  wakedoIcon: {
    source: require('../../../assets/images/wakedo/wakedo-icon.png'),
    width: 64,
    height: 64,
  },
} as const satisfies Record<string, WakedoImage>;
