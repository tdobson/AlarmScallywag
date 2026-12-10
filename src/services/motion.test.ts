/**
 * @fileoverview Motion sources: the native accelerometer in milli-g, and the web DeviceMotion
 * source converting m/s^2 and thinning samples to the requested interval.
 */
import type { AccelerometerMeasurement } from 'expo-sensors';

import { createAccelerometerMotionSource, getMotionSource, toMilliG } from './motion';
import { createDeviceMotionSource, metresPerSecondSquaredToMilliG } from './motion.web';

describe('accelerometer MotionSource', () => {
  function fakeAccelerometer() {
    let emit: (m: AccelerometerMeasurement) => void = () => {};
    const remove = jest.fn();
    const sensor = {
      isAvailableAsync: jest.fn(async () => true),
      setUpdateInterval: jest.fn(),
      addListener: jest.fn((listener: (m: AccelerometerMeasurement) => void) => {
        emit = listener;
        return { remove };
      }),
    };
    return { sensor, remove, emit: (m: AccelerometerMeasurement) => emit(m) };
  }

  it('converts g to milli-g at the requested rate', () => {
    const fake = fakeAccelerometer();
    const source = createAccelerometerMotionSource(fake.sensor);
    const listener = jest.fn();

    const unsubscribe = source.subscribe(200, listener);
    fake.emit({ x: 0.0123, y: -1, z: 0.5, timestamp: 1 });
    unsubscribe();

    expect(fake.sensor.setUpdateInterval).toHaveBeenCalledWith(200);
    expect(listener).toHaveBeenCalledWith(12, -1000, 500);
    expect(fake.remove).toHaveBeenCalled();
  });

  it('reports availability, and false when the check throws', async () => {
    const fake = fakeAccelerometer();
    await expect(createAccelerometerMotionSource(fake.sensor).isAvailable()).resolves.toBe(true);

    fake.sensor.isAvailableAsync.mockRejectedValue(new Error('no sensor'));
    await expect(createAccelerometerMotionSource(fake.sensor).isAvailable()).resolves.toBe(false);
  });

  it('subscribing without a sensor is a no-op', () => {
    const fake = fakeAccelerometer();
    fake.sensor.addListener.mockImplementation(() => {
      throw new Error('no sensor');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const unsubscribe = createAccelerometerMotionSource(fake.sensor).subscribe(200, jest.fn());

    expect(unsubscribe).not.toThrow();
    warn.mockRestore();
  });

  it('rounds to whole milli-g like the N900', () => {
    expect(toMilliG(0.0004)).toBe(0);
    expect(toMilliG(1.2345)).toBe(1235);
  });

  it('getMotionSource returns one shared instance', () => {
    expect(getMotionSource()).toBe(getMotionSource());
  });
});

describe('web DeviceMotion MotionSource', () => {
  type MotionListener = (event: Event) => void;
  const motionEvent = (x: number | null, y: number | null, z: number | null) =>
    ({ accelerationIncludingGravity: { x, y, z } }) as unknown as Event;

  /** A window-like target, as the browser gives it: no expo-sensors module in between. */
  function fakeWindow() {
    const listeners = new Set<MotionListener>();
    const target = {
      addEventListener: jest.fn((type: string, listener: MotionListener) => {
        if (type === 'devicemotion') {
          listeners.add(listener);
        }
      }),
      removeEventListener: jest.fn((_type: string, listener: MotionListener) => {
        listeners.delete(listener);
      }),
    };
    const emit = (event: Event) => {
      for (const listener of [...listeners]) {
        listener(event);
      }
    };
    return { target, emit, count: () => listeners.size };
  }

  it('listens to devicemotion, converts m/s^2 to milli-g and keeps one sample per interval', () => {
    let now = 0;
    const fake = fakeWindow();
    const source = createDeviceMotionSource(fake.target, () => now);
    const listener = jest.fn();
    const unsubscribe = source.subscribe(200, listener);

    fake.emit(motionEvent(9.80665, 0, -4.903325));
    now = 100;
    fake.emit(motionEvent(1, 1, 1));
    now = 200;
    fake.emit(motionEvent(0, 0.0980665, 0));
    unsubscribe();

    expect(listener.mock.calls).toEqual([
      [1000, 0, -500],
      [0, 10, 0],
    ]);
    expect(fake.count()).toBe(0);
  });

  it('skips events without data (desktop browsers send null axes)', () => {
    const fake = fakeWindow();
    const listener = jest.fn();
    createDeviceMotionSource(fake.target, () => 0).subscribe(200, listener);

    fake.emit(motionEvent(null, 0, 0));
    fake.emit({} as Event);

    expect(listener).not.toHaveBeenCalled();
    expect(metresPerSecondSquaredToMilliG(-9.80665)).toBe(-1000);
  });

  describe('availability', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('is true once a reading with data arrives', async () => {
      const fake = fakeWindow();
      const result = createDeviceMotionSource(fake.target, () => 0).isAvailable();

      fake.emit(motionEvent(null, null, null));
      fake.emit(motionEvent(0, 0, 9.8));

      await expect(result).resolves.toBe(true);
      expect(fake.count()).toBe(0);
    });

    it('is false when no reading with data arrives within a second', async () => {
      const fake = fakeWindow();
      const result = createDeviceMotionSource(fake.target, () => 0).isAvailable();

      fake.emit(motionEvent(null, null, null));
      jest.advanceTimersByTime(1000);

      await expect(result).resolves.toBe(false);
      expect(fake.count()).toBe(0);
    });

    it('is false without a window', async () => {
      await expect(createDeviceMotionSource(null).isAvailable()).resolves.toBe(false);
    });
  });
});
