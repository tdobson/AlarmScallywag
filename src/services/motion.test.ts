/**
 * @fileoverview Motion sources: the native accelerometer in milli-g, and the web DeviceMotion
 * source converting m/s^2 and thinning samples to the requested interval.
 */
import type { AccelerometerMeasurement, DeviceMotionMeasurement } from 'expo-sensors';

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
  const sample = (x: number | null, y: number, z: number) =>
    ({ accelerationIncludingGravity: { x, y, z, timestamp: 0 } }) as DeviceMotionMeasurement;

  function fakeDeviceMotion() {
    let emit: (m: DeviceMotionMeasurement) => void = () => {};
    const sensor = {
      isAvailableAsync: jest.fn(async () => false),
      addListener: jest.fn((listener: (m: DeviceMotionMeasurement) => void) => {
        emit = listener;
        return { remove: jest.fn() };
      }),
    };
    return { sensor, emit: (m: DeviceMotionMeasurement) => emit(m) };
  }

  it('converts m/s^2 to milli-g and keeps one sample per interval', () => {
    let now = 0;
    const fake = fakeDeviceMotion();
    const source = createDeviceMotionSource(fake.sensor, () => now);
    const listener = jest.fn();
    source.subscribe(200, listener);

    fake.emit(sample(9.80665, 0, -4.903325));
    now = 100;
    fake.emit(sample(1, 1, 1));
    now = 200;
    fake.emit(sample(0, 0.0980665, 0));

    expect(listener.mock.calls).toEqual([
      [1000, 0, -500],
      [0, 10, 0],
    ]);
  });

  it('skips samples without data (no sensor) and reports unavailability', async () => {
    const fake = fakeDeviceMotion();
    const source = createDeviceMotionSource(fake.sensor, () => 0);
    const listener = jest.fn();
    source.subscribe(200, listener);

    fake.emit(sample(null, 0, 0));

    expect(listener).not.toHaveBeenCalled();
    await expect(source.isAvailable()).resolves.toBe(false);
    expect(metresPerSecondSquaredToMilliG(-9.80665)).toBe(-1000);
  });
});
