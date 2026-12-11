/**
 * @fileoverview MotionSource for the Movement alarm on Android (and iOS): the expo-sensors
 * Accelerometer, converted from g to milli-g like the N900's MCE orientation readings
 * (legacy/maemo/src/modules/accelerometer.cpp). The web uses motion.web.ts.
 *
 * Ported from EvilAlarm's src/modules/accelerometer.h and accelerometer.cpp, Copyright (C) 2010
 * Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { Accelerometer } from 'expo-sensors';
import { APP_NAME } from '@/constants/brand';

import type { MotionSource } from '@/types/platform.types';

const MILLI_G_PER_G = 1000;

export function toMilliG(g: number): number {
  return Math.round(g * MILLI_G_PER_G);
}

type AccelerometerApi = Pick<
  typeof Accelerometer,
  'isAvailableAsync' | 'setUpdateInterval' | 'addListener'
>;

export function createAccelerometerMotionSource(
  sensor: AccelerometerApi = Accelerometer,
): MotionSource {
  return {
    async isAvailable() {
      try {
        return await sensor.isAvailableAsync();
      } catch {
        return false;
      }
    },
    subscribe(intervalMs, listener) {
      try {
        sensor.setUpdateInterval(intervalMs);
        const subscription = sensor.addListener(({ x, y, z }) => {
          listener(toMilliG(x), toMilliG(y), toMilliG(z));
        });
        return () => subscription.remove();
      } catch (error) {
        console.warn(`${APP_NAME}: no accelerometer`, error);
        return () => {};
      }
    },
  };
}

let instance: MotionSource | null = null;

/** The app-wide MotionSource (created on first use). */
export function getMotionSource(): MotionSource {
  instance ??= createAccelerometerMotionSource();
  return instance;
}
