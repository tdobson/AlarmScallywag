/**
 * @fileoverview Dev-only preview of the Ring screen, with a simulated session and no sound. Open
 * the web build with ?preview=ring. Optional query parameters:
 *   module=blubbels|normal|movement   the alarm type (default blubbels)
 *   state=snoozing|gaveup|test        start snoozing, already given up, or as a test alarm
 *   threshold=N                       Blubbels points needed (default 500)
 *   board=last                        Blubbels: one move from the end, to see the game-over message
 *   sensor=none                       Movement: pretend the phone has no motion sensor
 *   snoozes=N                         the most snoozes allowed (default 1)
 */
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { nearlyFinishedGame } from '@/components/blubbels/test-boards';
import { RingView } from '@/components/ring/RingView';
import { closesByItself } from '@/components/ring/ring-text';
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { paperTheme } from '@/constants/theme';
import { reduceSession, startSession } from '@/core/alarm/session';
import { applyEvent, stampEvent } from '@/hooks/useAlarmSessionStore';
import type { AlarmModuleId, AlarmSettings, SessionState } from '@/types/alarm.types';
import type { SessionInput } from '@/types/state.types';

const MODULE_IDS: readonly AlarmModuleId[] = ['blubbels', 'normal', 'movement'];
const MINUTE = 60_000;

function queryParams(): URLSearchParams {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

function numberParam(params: URLSearchParams, name: string, fallback: number): number {
  const value = Number(params.get(name) ?? Number.NaN);
  return Number.isFinite(value) ? value : fallback;
}

function moduleParam(params: URLSearchParams): AlarmModuleId {
  return MODULE_IDS.find((id) => id === params.get('module')) ?? 'blubbels';
}

function previewSettings(params: URLSearchParams): AlarmSettings {
  return {
    ...DEFAULT_SETTINGS,
    defaultModule: moduleParam(params),
    blubbelsThreshold: numberParam(params, 'threshold', DEFAULT_SETTINGS.blubbelsThreshold),
    numSnoozeMax: numberParam(params, 'snoozes', DEFAULT_SETTINGS.numSnoozeMax),
  };
}

function initialSession(params: URLSearchParams, settings: AlarmSettings): SessionState {
  const state = params.get('state');
  const now = Date.now();
  const module = settings.defaultModule;
  if (state === 'gaveup') {
    const startedAt = now - (settings.alarmTimeoutMin + 1) * MINUTE;
    const old = startSession(module, startedAt, { test: false });
    return reduceSession(old, { type: 'tick', now }, settings);
  }
  const session = startSession(module, now, { test: state === 'test' });
  return state === 'snoozing' ? reduceSession(session, { type: 'snooze', now }, settings) : session;
}

/** A gently wobbling reading, so the movement bar has something to show. */
function fakeLevel(now: number, threshold: number): number {
  return Math.round(threshold * (1 + Math.sin(now / 700)));
}

export default function RingPreview() {
  const [params] = useState(queryParams);
  const [settings] = useState(() => previewSettings(params));
  const [session, setSession] = useState(() => initialSession(params, settings));
  const [now, setNow] = useState(Date.now);
  const noSensor = params.get('sensor') === 'none';
  const motionAvailable = settings.defaultModule === 'movement' ? !noSensor : null;

  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setSession((s) => reduceSession(s, { type: 'tick', now: t }, settings));
    }, 1000);
    return () => clearInterval(timer);
  }, [settings]);

  const send = (input: SessionInput) =>
    setSession((s) => applyEvent(s, stampEvent(input, Date.now()), settings, motionAvailable));
  const close = () => setSession(initialSession(params, settings));

  useEffect(() => {
    if (closesByItself(session)) {
      setSession(initialSession(params, settings));
    }
  }, [session, params, settings]);

  const game = params.get('board') === 'last' ? { initialState: nearlyFinishedGame() } : {};
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <RingView
          session={session}
          settings={settings}
          now={now}
          motion={{
            available: motionAvailable,
            level: noSensor ? 0 : fakeLevel(now, settings.movementThreshold),
          }}
          send={send}
          close={close}
          gameOptions={game}
        />
      </PaperProvider>
    </SafeAreaProvider>
  );
}
