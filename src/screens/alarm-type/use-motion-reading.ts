/**
 * @fileoverview The live accelerometer value on the Movement settings, as in
 * alarm_movement_settings.cpp: the largest change on any axis between two readings, in milli-g.
 *
 * Ported from EvilAlarm's src/modules/alarm_movement_settings.cpp by Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useEffect, useState } from 'react';
import { ACCELEROMETER_POLL_MS } from '@/constants/defaults';
import { getMotionSource } from '@/services/motion';

export interface MotionSample {
  x: number;
  y: number;
  z: number;
}

export function maxAxisDifference(a: MotionSample, b: MotionSample): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}

export interface MotionReading {
  /** null while the check is still running. */
  available: boolean | null;
  /** The latest change, null before the second reading. */
  value: number | null;
}

/** Reads the accelerometer while `active` (the Movement type is chosen and the screen is open). */
export function useMotionReading(active: boolean): MotionReading {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [value, setValue] = useState<number | null>(null);

  useEffect(() => {
    if (!active) {
      return;
    }
    const source = getMotionSource();
    let cancelled = false;
    let unsubscribe = () => {};
    let last: MotionSample | null = null;
    source
      .isAvailable()
      .then((ok) => {
        if (cancelled) {
          return;
        }
        setAvailable(ok);
        if (!ok) {
          return;
        }
        unsubscribe = source.subscribe(ACCELEROMETER_POLL_MS, (x, y, z) => {
          const sample = { x, y, z };
          if (last !== null) {
            setValue(maxAxisDifference(last, sample));
          }
          last = sample;
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAvailable(false);
        }
      });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [active]);

  return { available, value };
}
