/**
 * @fileoverview The live alarm session (AlarmSessionValue in src/types/state.types.ts).
 *
 * A session starts when the platform rings (or is found ringing on launch), or from "Test alarm".
 * While it lasts the provider ticks every second, turns the session into sound through the
 * platform, schedules the snooze, feeds the Movement sensors in, and when the session is
 * dismissed stops the ring and tells the app state which alarm is done (a one-shot alarm goes
 * off, and the schedule is handed over again). The rules
 * themselves are in src/core/alarm/session.ts; the wiring is in src/hooks/useAlarm*.ts.
 */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLatest } from '@/components/wakedo/useLatest';
import { APP_NAME } from '@/constants/brand';
import { pickGame } from '@/core/alarm/games';
import { giveUpAfterMs, startSession } from '@/core/alarm/session';
import { useAlarmBackground } from '@/hooks/useAlarmBackground';
import { useAlarmRingEvents } from '@/hooks/useAlarmRingEvents';
import { type AlarmMotion, useAlarmSensors } from '@/hooks/useAlarmSensors';
import { applyEvent, stampEvent, useAlarmSessionStore } from '@/hooks/useAlarmSessionStore';
import { useAlarmTicker } from '@/hooks/useAlarmTicker';
import { getMotionSource } from '@/services/motion';
import { getPowerSource } from '@/services/power';
import type { MotionSource, PowerSource } from '@/types/platform.types';
import type { AlarmSessionValue, SessionInput } from '@/types/state.types';
import { useAppState } from './AppStateProvider';

export type { AlarmMotion } from '@/hooks/useAlarmSensors';

const AlarmSessionContext = createContext<AlarmSessionValue | null>(null);
const NO_MOTION: AlarmMotion = { available: null, level: 0 };
const AlarmMotionContext = createContext<AlarmMotion>(NO_MOTION);

interface AlarmSessionProviderProps {
  children: ReactNode;
  /** Clock (epoch ms), for tests. */
  now?: () => number;
  /** Tests pass fakes; the app uses getMotionSource() and getPowerSource(). */
  motionSource?: MotionSource;
  powerSource?: PowerSource;
}

export function AlarmSessionProvider({
  children,
  now = Date.now,
  motionSource,
  powerSource,
}: AlarmSessionProviderProps) {
  const { data, actions, platform } = useAppState();
  const settingsRef = useLatest(data.settings);
  const alarmsRef = useLatest(data.alarms);
  const onFinished = useLatest(actions.alarmFinished);
  const motionRef = useRef<boolean | null>(null);
  const [clock, setClock] = useState(now);
  const store = useAlarmSessionStore({ platform, settingsRef, onFinished, now });
  const { session, sessionRef, commit } = store;

  const send = useCallback(
    (input: SessionInput) => {
      const current = sessionRef.current;
      if (current === null) {
        return;
      }
      const event = stampEvent(input, now());
      commit(applyEvent(current, event, settingsRef.current, motionRef.current));
    },
    [sessionRef, commit, now, settingsRef],
  );

  const ringing = session !== null && session.phase !== 'dismissed';
  useAlarmTicker(ringing, now, (t) => {
    setClock(t);
    send({ type: 'tick' });
  });
  useAlarmBackground(ringing, () => send({ type: 'background' }));
  useAlarmRingEvents({ platform, settingsRef, alarmsRef, sessionRef, commit, now });
  const motion = useAlarmSensors({
    session,
    chargerStops: data.settings.turnOffViaCharger,
    motionSource: useMemo(() => motionSource ?? getMotionSource(), [motionSource]),
    powerSource: useMemo(() => powerSource ?? getPowerSource(), [powerSource]),
    send,
  });
  motionRef.current = motion.available;

  const startTest = useCallback(() => {
    const current = sessionRef.current;
    if (current !== null && current.phase !== 'dismissed') {
      return;
    }
    const settings = settingsRef.current;
    const t = now();
    setClock(t);
    platform
      .startRinging({
        volume: settings.maxVolumePct / 100,
        vibrate: settings.useVibration,
        sound: settings.sound,
        test: true,
        timeoutMs: giveUpAfterMs(settings),
      })
      .catch((error: unknown) => console.warn(`${APP_NAME}: could not start the test`, error));
    commit(
      startSession(settings.defaultModule, t, { test: true, game: pickGame(settings.games, t) }),
      true,
    );
  }, [sessionRef, settingsRef, now, platform, commit]);

  const close = useCallback(() => {
    if (sessionRef.current?.phase === 'dismissed') {
      commit(null);
    }
  }, [sessionRef, commit]);

  const value = useMemo<AlarmSessionValue>(
    () => ({ session, now: clock, send, startTest, close }),
    [session, clock, send, startTest, close],
  );
  return (
    <AlarmSessionContext.Provider value={value}>
      <AlarmMotionContext.Provider value={motion}>{children}</AlarmMotionContext.Provider>
    </AlarmSessionContext.Provider>
  );
}

export function useAlarmSession(): AlarmSessionValue {
  const value = useContext(AlarmSessionContext);
  if (value === null) {
    throw new Error('useAlarmSession must be used inside <AlarmSessionProvider>');
  }
  return value;
}

/** The Movement alarm's sensor: whether there is one, and how much the phone is moving. */
export function useAlarmMotion(): AlarmMotion {
  return useContext(AlarmMotionContext);
}
