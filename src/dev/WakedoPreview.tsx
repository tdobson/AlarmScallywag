/**
 * @fileoverview Dev-only preview of the Home card: the Wakedo clock on the front, the alarm
 * settings page (AlarmSetupPanel) on the back. Open the web build with ?preview=wakedo.
 *
 *   ?preview=wakedo                    gallery: live cards (portrait and landscape) and every face
 *   ?preview=wakedo&fill=1             one live card filling the window, as on a phone
 *   &flipped=1                         start on the back (the alarm settings)
 *   &alarm=0                           start with the alarm off
 *
 * Everything shares one bit of state, so the cards stay in step. The time left uses the real
 * alarm maths from src/core/alarm/time.ts.
 */
import { type ReactNode, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlarmSetupPanel } from '@/components/alarm-setup';
import { FlipCard } from '@/components/wakedo/FlipCard';
import { useWallClock } from '@/components/wakedo/useWallClock';
import { WakedoFront } from '@/components/wakedo/WakedoFront';
import { paperTheme, WAKEDO_COLORS } from '@/constants/theme';
import { nextTriggerAt, untilAlarmText } from '@/core/alarm/time';
import type { AlarmTime } from '@/types/alarm.types';

const ALARM_TYPES = ['Blubbels', 'Normal', 'Movement'] as const;
const PORTRAIT_BOX = { width: 360, height: 740 };
const ARTBOARD_RATIO = 424 / 800;

function queryParam(name: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get(name);
}

interface PreviewState {
  now: Date;
  time: AlarmTime;
  alarmOn: boolean;
  flipped: boolean;
  typeIndex: number;
  setTime: (time: AlarmTime) => void;
  setAlarmOn: (on: boolean) => void;
  toggleFlipped: () => void;
  nextType: () => void;
}

function usePreviewState(): PreviewState {
  const now = useWallClock();
  const [time, setTime] = useState<AlarmTime>({ hours: 7, minutes: 30 });
  const [alarmOn, setAlarmOn] = useState(() => queryParam('alarm') !== '0');
  const [flipped, setFlipped] = useState(() => queryParam('flipped') === '1');
  const [typeIndex, setTypeIndex] = useState(0);
  return {
    now,
    time,
    alarmOn,
    flipped,
    typeIndex,
    setTime,
    setAlarmOn,
    toggleFlipped: () => setFlipped((value) => !value),
    nextType: () => setTypeIndex((index) => (index + 1) % ALARM_TYPES.length),
  };
}

function Faces({ state, only }: { state: PreviewState; only?: 'front' | 'back' }) {
  const { now, time, alarmOn } = state;
  const untilText = useMemo(
    () => (alarmOn ? untilAlarmText(nextTriggerAt(time, now), now.getTime()) : null),
    [alarmOn, time, now],
  );
  const front = (
    <WakedoFront now={now} alarm={alarmOn ? time : null} onFlip={state.toggleFlipped} />
  );
  const back = (
    <AlarmSetupPanel
      hours={time.hours}
      minutes={time.minutes}
      alarmOn={alarmOn}
      untilText={untilText}
      alarmTypeName={ALARM_TYPES[state.typeIndex]}
      onChangeTime={state.setTime}
      onToggleAlarm={state.setAlarmOn}
      onPressHistory={() => console.log('[preview] Previous alarms')}
      onPressAlarmType={state.nextType}
      onFlip={state.toggleFlipped}
    />
  );
  if (only === 'front') {
    return front;
  }
  if (only === 'back') {
    return back;
  }
  return <FlipCard flipped={state.flipped} front={front} back={back} />;
}

function Box({
  title,
  width,
  height,
  children,
}: {
  title: string;
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <View style={styles.boxWrap}>
      <Text style={styles.caption}>{title}</Text>
      <View style={[styles.box, { width, height }]}>{children}</View>
    </View>
  );
}

function Toolbar({ state }: { state: PreviewState }) {
  return (
    <View style={styles.toolbar}>
      <Text style={styles.heading}>Wakedo preview</Text>
      <Pressable style={styles.button} onPress={state.toggleFlipped} testID="preview-flip">
        <Text style={styles.buttonText}>{state.flipped ? 'Show front' : 'Flip to back'}</Text>
      </Pressable>
      <Pressable
        style={styles.button}
        onPress={() => state.setAlarmOn(!state.alarmOn)}
        testID="preview-alarm"
      >
        <Text style={styles.buttonText}>{state.alarmOn ? 'Alarm on' : 'Alarm off'}</Text>
      </Pressable>
      <Text style={styles.caption}>
        Alarm {String(state.time.hours).padStart(2, '0')}:
        {String(state.time.minutes).padStart(2, '0')}
      </Text>
    </View>
  );
}

function Gallery({ state }: { state: PreviewState }) {
  const screen = useWindowDimensions();
  const wide = Math.min(800, Math.max(280, screen.width - 32));
  const landscape = { width: wide, height: Math.round(wide * ARTBOARD_RATIO) };
  const portrait = {
    width: Math.min(PORTRAIT_BOX.width, screen.width - 32),
    height: PORTRAIT_BOX.height,
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Toolbar state={state} />
      <View style={styles.wrap}>
        <Box title="Live card, portrait" {...portrait}>
          <Faces state={state} />
        </Box>
        <Box title="Live card, landscape (800 x 424 artboard)" {...landscape}>
          <Faces state={state} />
        </Box>
      </View>
      <View style={styles.wrap}>
        <Box title="Front, portrait" {...portrait}>
          <Faces state={state} only="front" />
        </Box>
        <Box title="Back, portrait" {...portrait}>
          <Faces state={state} only="back" />
        </Box>
      </View>
      <View style={styles.wrap}>
        <Box title="Front, landscape" {...landscape}>
          <Faces state={state} only="front" />
        </Box>
        <Box title="Back, landscape" {...landscape}>
          <Faces state={state} only="back" />
        </Box>
      </View>
    </ScrollView>
  );
}

function Preview() {
  const state = usePreviewState();
  if (queryParam('fill') === '1') {
    return (
      <View style={styles.fill} testID="preview-fill">
        <Faces state={state} />
      </View>
    );
  }
  return <Gallery state={state} />;
}

export default function WakedoPreview() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <Preview />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: WAKEDO_COLORS.background },
  page: { flex: 1, backgroundColor: '#0b0b0d' },
  pageContent: { padding: 16, gap: 16 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  heading: { color: WAKEDO_COLORS.timeText, fontSize: 20, fontWeight: '600' },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#2b2c32',
    borderWidth: 1,
    borderColor: '#44444a',
  },
  buttonText: { color: WAKEDO_COLORS.timeText, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  boxWrap: { gap: 6 },
  caption: { color: WAKEDO_COLORS.label, fontSize: 13 },
  box: { overflow: 'hidden', borderWidth: 1, borderColor: '#333338' },
});
