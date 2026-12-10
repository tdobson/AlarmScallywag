/**
 * @fileoverview The sensors of the Movement alarm (alarm_movement.cpp): the accelerometer while it
 * rings (polling stops during a snooze, as the original deleted its Accelerometer), and the
 * charger when "Stop alarm when charger is plugged in" is on. Readings go to the session as
 * 'motion' and 'charger' events; the movement between two samples is kept for the Ring screen.
 *
 * Ported from EvilAlarm's src/modules/alarm_movement.cpp, Copyright (C) 2010 Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useEffect, useState } from 'react';
import { useLatest } from '@/components/wakedo/useLatest';
import { ACCELEROMETER_POLL_MS } from '@/constants/defaults';
import type { SessionState } from '@/types/alarm.types';
import type { MotionSource, PowerSource } from '@/types/platform.types';
import type { SessionInput } from '@/types/state.types';

export interface AlarmMotion {
  /** null until checked (or when no Movement alarm is on). */
  available: boolean | null;
  /** Largest change on one axis between the last two samples, milli-g. 0 before two samples. */
  level: number;
}

export interface SensorsDeps {
  session: SessionState | null;
  chargerStops: boolean;
  motionSource: MotionSource;
  powerSource: PowerSource;
  send(event: SessionInput): void;
}

type Sample = { x: number; y: number; z: number };

export function movementBetween(a: Sample | null, b: Sample): number {
  if (a === null) {
    return 0;
  }
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}

function useMotion(polling: boolean, source: MotionSource, send: SensorsDeps['send']) {
  const [motion, setMotion] = useState<AlarmMotion>({ available: null, level: 0 });
  const latestSend = useLatest(send);

  useEffect(() => {
    if (!polling) {
      setMotion((m) => (m.level === 0 ? m : { ...m, level: 0 }));
      return;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    let last: Sample | null = null;
    const onSample = (x: number, y: number, z: number) => {
      const level = movementBetween(last, { x, y, z });
      last = { x, y, z };
      setMotion((m) => (m.level === level ? m : { ...m, level }));
      latestSend.current({ type: 'motion', x, y, z });
    };
    source.isAvailable().then(
      (available) => {
        if (cancelled) {
          return;
        }
        setMotion((m) => (m.available === available ? m : { ...m, available }));
        if (available) {
          unsubscribe = source.subscribe(ACCELEROMETER_POLL_MS, onSample);
        }
      },
      () => {
        if (!cancelled) {
          setMotion((m) => ({ ...m, available: false }));
        }
      },
    );
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [polling, source, latestSend]);

  return motion;
}

function useCharger(listening: boolean, source: PowerSource, send: SensorsDeps['send']) {
  const latestSend = useLatest(send);
  useEffect(() => {
    if (!listening) {
      return;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    source.isAvailable().then(
      (available) => {
        if (!cancelled && available) {
          unsubscribe = source.subscribe((connected) => {
            latestSend.current({ type: 'charger', connected });
          });
        }
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [listening, source, latestSend]);
}

export function useAlarmSensors(deps: SensorsDeps): AlarmMotion {
  const { session, chargerStops, motionSource, powerSource, send } = deps;
  const movement = session !== null && session.module === 'movement';
  const polling = movement && session.phase === 'ringing';
  const listening = movement && chargerStops && session.phase !== 'dismissed';
  const motion = useMotion(polling, motionSource, send);
  useCharger(listening, powerSource, send);
  return movement ? motion : { available: null, level: 0 };
}
