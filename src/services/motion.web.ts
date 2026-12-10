/**
 * @fileoverview MotionSource on the web. expo-sensors' Accelerometer on the web reports device
 * orientation angles rather than acceleration, so this uses DeviceMotion's
 * accelerationIncludingGravity (m/s^2) and converts it to milli-g, matching the native readings.
 * Browsers send motion events at their own rate (often 60 a second), so samples are thinned to
 * one per intervalMs: the Movement alarm compares consecutive samples, and closer samples would
 * make it less sensitive. Desktop browsers have no motion sensor: isAvailable() resolves false.
 */
import { DeviceMotion, type DeviceMotionMeasurement } from 'expo-sensors';

import type { MotionSource } from '@/types/platform.types';

/** Standard gravity in m/s^2. */
const STANDARD_GRAVITY = 9.80665;

export function metresPerSecondSquaredToMilliG(value: number): number {
  return Math.round((value / STANDARD_GRAVITY) * 1000);
}

type Listener = (x: number, y: number, z: number) => void;

function forwardEvery(intervalMs: number, now: () => number, listener: Listener) {
  let last = Number.NEGATIVE_INFINITY;
  return ({ accelerationIncludingGravity: a }: DeviceMotionMeasurement) => {
    // Browsers may send null axes (no sensor), despite the type.
    if (!a || typeof a.x !== 'number' || typeof a.y !== 'number' || typeof a.z !== 'number') {
      return;
    }
    const time = now();
    if (time - last < intervalMs) {
      return;
    }
    last = time;
    listener(
      metresPerSecondSquaredToMilliG(a.x),
      metresPerSecondSquaredToMilliG(a.y),
      metresPerSecondSquaredToMilliG(a.z),
    );
  };
}

export function createDeviceMotionSource(
  sensor: Pick<typeof DeviceMotion, 'isAvailableAsync' | 'addListener'> = DeviceMotion,
  now: () => number = () => Date.now(),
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
        const subscription = sensor.addListener(forwardEvery(intervalMs, now, listener));
        return () => subscription.remove();
      } catch (error) {
        console.warn('EvilAlarm: no motion sensor', error);
        return () => {};
      }
    },
  };
}

let instance: MotionSource | null = null;

/** The app-wide MotionSource (created on first use). */
export function getMotionSource(): MotionSource {
  instance ??= createDeviceMotionSource();
  return instance;
}
