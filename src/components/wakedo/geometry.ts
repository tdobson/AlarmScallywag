/**
 * @fileoverview Positions and sizes of the Wakedo pieces, in the original 800 x 424 artboard
 * pixels, copied from legacy/maemo/qml/*.qml. Components multiply them by their `scale`.
 */
import { Platform } from 'react-native';

/** main.qml / Wakedo.qml: the N900 screen the art was drawn for. */
export const ARTBOARD = { width: 800, height: 424 } as const;

export interface HandSpec {
  /** Image position inside the clock box. */
  x: number;
  y: number;
  /** Rotation origin inside the image. */
  originX: number;
  originY: number;
}

/** Clock2.qml: a 320 x 424 box at x 30 in TimeDisplay. Hands in declaration (paint) order. */
export const CLOCK = {
  x: 30,
  y: 0,
  width: 320,
  height: 424,
  second: { x: 157.5, y: 170, originX: 2.5, originY: 80 },
  hour: { x: 154.5, y: 164, originX: 5, originY: 85 },
  minute: { x: 156.5, y: 141, originX: 5, originY: 107 },
  alarm: { x: 157.5, y: 170, originX: 2.5, originY: 80 },
} as const satisfies Record<string, number | HandSpec>;

/** TimeText.qml inside TimeDisplay.qml. */
export const TIME_TEXT = {
  x: 379,
  y: 97,
  width: 420,
  height: 177,
  time: { x: 10, y: 0, fontSize: 100 },
  noAlarm: { x: 15, y: 130, fontSize: 30 },
  alarmRow: { x: 15, y: 113, height: 64, textX: 80, fontSize: 30 },
} as const;

/** TimeDisplayCorner.qml and AlarmSettingsCorner.qml. */
export const CORNER = {
  width: 240,
  height: 150,
  bell: { x: 160, y: 67 },
  ok: { right: 18, bottom: 14, fontSize: 36 },
} as const;

/** AlarmSwitch.qml + Switch.qml. The knob sits LEFT when on (covering "OFF"). */
export const SWITCH = {
  width: 248,
  height: 195,
  label: { x: 6, y: 0 },
  track: { x: 0, y: 66, width: 247, height: 129 },
  off: { x: 26, y: 40, fontSize: 41 },
  icon: { x: 147, y: 9 },
  /** "ON" is centred under the icon, 13 px into it. */
  onTop: 60,
  knob: { y: 2, size: 127, onX: 1, offX: 118 },
  durationMs: 200,
} as const;

/** Spinner.qml: spinner-bg.png with its highlight band centred at y 143. */
export const SPINNER = {
  width: 240,
  height: 275,
  itemHeight: 62,
  centerY: 143,
  fontSize: 40,
} as const;

/** AlarmSettings.qml, with the (-1, -7) offset of the title/spinner Item applied. */
export const SETTINGS = {
  titleText: { x: 69, y: 11 },
  titleBell: { x: 13, y: 15, size: 48 },
  hourSpinner: { x: 20, y: 76 },
  minuteSpinner: { x: 277, y: 76 },
  spinnerGap: 17,
  alarmSwitch: { x: 534, y: 12 },
  until: { x: 534, y: 218, fontSize: 28 },
  historyLink: { x: 35, y: 368, width: 240, height: 62 },
  typeLink: { x: 292, y: 368, width: 244, height: 62 },
  linkFontSize: 28,
} as const;

/** font.pointSize: 35 in the QML, which Qt drew at about 46 px. */
export const LABEL_FONT_SIZE = 46;

/** Animated's native driver does not exist on web (react-native-web falls back with a warning). */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Text drawn on the art keeps its size: system font scaling would push it off the images.
 * Not selectable, so dragging the switch or a spinner with a mouse does not select text.
 */
export const ART_TEXT_PROPS = { allowFontScaling: false, selectable: false } as const;

/** Qt's Text.Raised: the same text in styleColor, one pixel lower, underneath. */
export function raisedShadow(color: string, scale: number) {
  return {
    textShadowColor: color,
    textShadowOffset: { width: 0, height: Math.max(1, scale) },
    textShadowRadius: 1,
  };
}
