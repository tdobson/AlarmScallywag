/**
 * @fileoverview MotionSource on the web: the browser's 'devicemotion' event, read directly.
 * expo-sensors is not used here: its web Accelerometer reports orientation angles, and its web
 * DeviceMotion has no addListener, so subscribing through it throws. accelerationIncludingGravity
 * (m/s^2) is converted to milli-g, matching the native readings. Browsers send motion events at
 * their own rate (often 60 a second), so samples are thinned to one per intervalMs: the Movement
 * alarm compares consecutive samples, and closer samples would make it less sensitive.
 * Desktop browsers have no motion sensor (some send events with null axes), and iOS Safari sends
 * nothing until the user grants motion access: in both cases no reading arrives within
 * AVAILABILITY_TIMEOUT_MS and isAvailable() resolves false, so the Ring screen offers Stop.
 */
import type { MotionSource } from '@/types/platform.types';

/** Standard gravity in m/s^2. */
const STANDARD_GRAVITY = 9.80665;
const EVENT = 'devicemotion';
/** How long to wait for a first reading with data before calling the sensor missing. */
const AVAILABILITY_TIMEOUT_MS = 1000;

export function metresPerSecondSquaredToMilliG(value: number): number {
  return Math.round((value / STANDARD_GRAVITY) * 1000);
}

/** The part of `window` this needs; null where there is no window. */
export type MotionEventTarget = Pick<Window, 'addEventListener' | 'removeEventListener'> | null;

type Listener = (x: number, y: number, z: number) => void;
type Axes = { x: number; y: number; z: number };

function readAxes(event: Event): Axes | null {
  const a = (event as Partial<DeviceMotionEvent>).accelerationIncludingGravity;
  // Browsers without a sensor send null axes.
  if (!a || typeof a.x !== 'number' || typeof a.y !== 'number' || typeof a.z !== 'number') {
    return null;
  }
  return { x: a.x, y: a.y, z: a.z };
}

function forwardEvery(intervalMs: number, now: () => number, listener: Listener) {
  let last = Number.NEGATIVE_INFINITY;
  return (event: Event) => {
    const a = readAxes(event);
    if (a === null) {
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

function waitForReading(target: NonNullable<MotionEventTarget>): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (available: boolean) => {
      clearTimeout(timer);
      target.removeEventListener(EVENT, onMotion);
      resolve(available);
    };
    const onMotion = (event: Event) => {
      if (readAxes(event) !== null) {
        finish(true);
      }
    };
    const timer = setTimeout(() => finish(false), AVAILABILITY_TIMEOUT_MS);
    target.addEventListener(EVENT, onMotion);
  });
}

function defaultTarget(): MotionEventTarget {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return null;
  }
  return window;
}

export function createDeviceMotionSource(
  target: MotionEventTarget = defaultTarget(),
  now: () => number = () => Date.now(),
): MotionSource {
  return {
    async isAvailable() {
      if (target === null) {
        return false;
      }
      try {
        return await waitForReading(target);
      } catch {
        return false;
      }
    },
    subscribe(intervalMs, listener) {
      if (target === null) {
        return () => {};
      }
      const onMotion = forwardEvery(intervalMs, now, listener);
      target.addEventListener(EVENT, onMotion);
      return () => target.removeEventListener(EVENT, onMotion);
    },
  };
}

let instance: MotionSource | null = null;

/** The app-wide MotionSource (created on first use). */
export function getMotionSource(): MotionSource {
  instance ??= createDeviceMotionSource();
  return instance;
}
