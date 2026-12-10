/**
 * @fileoverview The back of the Wakedo card (AlarmSettings.qml): "Alarm time:" with the hour and
 * minute wheels, the alarm switch, the time left, the links to the history and the alarm type,
 * and the "Ok!" corner that turns the card back. Presentational: props in, callbacks out.
 * Wide containers get the original layout scaled to fit; tall ones a single column.
 */
import { Image, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { WAKEDO_COLORS } from '@/constants/theme';
import type { AlarmTime } from '@/types/alarm.types';
import { AlarmSwitch } from './AlarmSwitch';
import { SETTINGS } from './geometry';
import { WAKEDO_IMAGES } from './images';
import { BACK_PORTRAIT, backPortraitMetrics, fitArtboard, layoutMode, type Size } from './layout';
import { PageCorner } from './PageCorner';
import { SettingsLink } from './SettingsLink';
import { SettingsTitle } from './SettingsTitle';
import { TimeSpinner } from './TimeSpinner';
import { UntilText } from './UntilText';
import { useContainerSize } from './useContainerSize';
import { type SpinnerHandlers, useSpinnerHandlers } from './useSpinnerHandlers';

export interface WakedoBackProps {
  hours: number;
  minutes: number;
  alarmOn: boolean;
  /** The time left, e.g. "9 hours 36 minutes". Shown under "Until alarm:" while the alarm is on. */
  untilText: string | null;
  /** The alarm type's name, e.g. "Blubbels": the link reads "Blubbels alarm >". */
  alarmTypeName: string;
  /** A wheel came to rest on a new time. */
  onChangeTime: (time: AlarmTime) => void;
  onToggleAlarm: (on: boolean) => void;
  onPressHistory: () => void;
  onPressAlarmType: () => void;
  /** Back to the clock (the "Ok!" corner). */
  onFlip: () => void;
  /** True while either wheel is being dragged or is still turning. */
  onSpinnersMovingChange?: (moving: boolean) => void;
  testID?: string;
}

interface FaceProps extends WakedoBackProps {
  size: Size;
  handlers: SpinnerHandlers;
}

interface SpinnerPairProps {
  hours: number;
  minutes: number;
  handlers: SpinnerHandlers;
  scale: number;
  hourStyle?: StyleProp<ViewStyle>;
  minuteStyle?: StyleProp<ViewStyle>;
}

function SpinnerPair({
  hours,
  minutes,
  handlers,
  scale,
  hourStyle,
  minuteStyle,
}: SpinnerPairProps) {
  return (
    <>
      <TimeSpinner
        count={24}
        value={hours}
        onChange={handlers.onHourChange}
        onMovingChange={handlers.onHourMoving}
        scale={scale}
        style={hourStyle}
        testID="spinner-hours"
        accessibilityLabel="Alarm hour"
      />
      <TimeSpinner
        count={60}
        value={minutes}
        onChange={handlers.onMinuteChange}
        onMovingChange={handlers.onMinuteMoving}
        scale={scale}
        style={minuteStyle}
        testID="spinner-minutes"
        accessibilityLabel="Alarm minutes"
      />
    </>
  );
}

interface LinksProps {
  alarmTypeName: string;
  onPressHistory: () => void;
  onPressAlarmType: () => void;
  scale: number;
  historyStyle: StyleProp<ViewStyle>;
  typeStyle: StyleProp<ViewStyle>;
  /** One above the other (portrait): their touch targets grow away from each other. */
  stacked?: boolean;
}

function Links({
  alarmTypeName,
  onPressHistory,
  onPressAlarmType,
  scale,
  historyStyle,
  typeStyle,
  stacked = false,
}: LinksProps) {
  return (
    <>
      <SettingsLink
        label="Previous alarms >"
        onPress={onPressHistory}
        scale={scale}
        style={historyStyle}
        grow={stacked ? 'up' : 'both'}
        testID="link-history"
      />
      <SettingsLink
        label={`${alarmTypeName} alarm >`}
        onPress={onPressAlarmType}
        scale={scale}
        style={typeStyle}
        grow={stacked ? 'down' : 'both'}
        testID="link-alarm-type"
      />
    </>
  );
}

/** An absolutely positioned box at artboard (x, y), optionally sized, scaled by s. */
function at(s: number, x: number, y: number, width?: number, height?: number): ViewStyle {
  return {
    position: 'absolute',
    left: x * s,
    top: y * s,
    width: width === undefined ? undefined : width * s,
    height: height === undefined ? undefined : height * s,
  };
}

function LandscapeBack(props: FaceProps) {
  const fit = fitArtboard(props.size);
  const s = fit.scale;
  const { titleBell, titleText, hourSpinner, minuteSpinner, alarmSwitch, until } = SETTINGS;
  const { historyLink: history, typeLink: type } = SETTINGS;
  return (
    <View
      style={[
        styles.artboard,
        { left: fit.left, top: fit.top, width: fit.width, height: fit.height },
      ]}
    >
      <Image source={WAKEDO_IMAGES.plainBg.source} style={styles.fill} />
      <SettingsTitle scale={s} style={at(s, titleBell.x, titleText.y)} />
      <SpinnerPair
        {...props}
        scale={s}
        hourStyle={at(s, hourSpinner.x, hourSpinner.y)}
        minuteStyle={at(s, minuteSpinner.x, minuteSpinner.y)}
      />
      <AlarmSwitch
        value={props.alarmOn}
        onValueChange={props.onToggleAlarm}
        scale={s}
        style={at(s, alarmSwitch.x, alarmSwitch.y)}
      />
      <UntilText
        alarmOn={props.alarmOn}
        untilText={props.untilText}
        scale={s}
        style={at(s, until.x, until.y)}
      />
      <Links
        {...props}
        scale={s}
        historyStyle={at(s, history.x, history.y, history.width, history.height)}
        typeStyle={at(s, type.x, type.y, type.width, type.height)}
      />
      <PageCorner variant="ok" onPress={props.onFlip} scale={s} style={styles.corner} />
    </View>
  );
}

function PortraitBack(props: FaceProps) {
  const m = backPortraitMetrics(props.size);
  const s = m.scale;
  const b = BACK_PORTRAIT;
  const linkStyle = { width: SETTINGS.typeLink.width * s, height: b.linkHeight * s };
  return (
    <View style={styles.fill}>
      <Image source={WAKEDO_IMAGES.plainBg.source} style={styles.fill} resizeMode="stretch" />
      <View style={[styles.column, { left: m.left, top: m.top, width: b.contentWidth * s }]}>
        <SettingsTitle scale={s} style={{ height: b.titleHeight * s }} />
        <View style={[styles.row, { marginTop: b.gapAfterTitle * s }]}>
          <SpinnerPair {...props} scale={s} minuteStyle={{ marginLeft: SETTINGS.spinnerGap * s }} />
        </View>
        <AlarmSwitch
          value={props.alarmOn}
          onValueChange={props.onToggleAlarm}
          scale={s}
          style={{ marginTop: b.gapAfterSpinners * s }}
        />
        <UntilText
          alarmOn={props.alarmOn}
          untilText={props.untilText}
          scale={s}
          style={{ marginTop: b.gapAfterSwitch * s, height: b.untilHeight * s }}
        />
        <Links
          {...props}
          scale={s}
          historyStyle={[linkStyle, { marginTop: b.gapAfterUntil * s }]}
          typeStyle={linkStyle}
          stacked
        />
      </View>
      <PageCorner variant="ok" onPress={props.onFlip} scale={m.cornerScale} style={styles.corner} />
    </View>
  );
}

export function WakedoBack(props: WakedoBackProps) {
  const { size, onLayout } = useContainerSize();
  const handlers = useSpinnerHandlers(
    { hours: props.hours, minutes: props.minutes },
    props.onChangeTime,
    props.onSpinnersMovingChange,
  );
  const Face = layoutMode(size) === 'landscape' ? LandscapeBack : PortraitBack;
  return (
    <View style={styles.root} onLayout={onLayout} testID={props.testID}>
      <Face {...props} size={size} handlers={handlers} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: WAKEDO_COLORS.background, overflow: 'hidden' },
  artboard: { position: 'absolute', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  column: { position: 'absolute' },
  row: { flexDirection: 'row' },
  corner: { position: 'absolute', right: 0, bottom: 0 },
});
