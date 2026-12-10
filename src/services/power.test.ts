/**
 * @fileoverview The charger source reports plugging in and unplugging, never the state the phone
 * was already in.
 */
import { BatteryState, type BatteryStateEvent } from 'expo-battery';

import { createBatteryPowerSource, getPowerSource, isPluggedIn } from './power';

/** Lets pending promise callbacks run. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function fakeBattery(initial: BatteryState) {
  let emit: (event: BatteryStateEvent) => void = () => {};
  const remove = jest.fn();
  const battery = {
    isAvailableAsync: jest.fn(async () => true),
    getBatteryStateAsync: jest.fn(async () => initial),
    addBatteryStateListener: jest.fn((listener: (event: BatteryStateEvent) => void) => {
      emit = listener;
      return { remove };
    }),
  };
  return { battery, remove, emit: (batteryState: BatteryState) => emit({ batteryState }) };
}

describe('battery PowerSource', () => {
  it('reports plugging in and unplugging', async () => {
    const fake = fakeBattery(BatteryState.UNPLUGGED);
    const listener = jest.fn();
    const unsubscribe = createBatteryPowerSource(fake.battery).subscribe(listener);
    await flush();

    fake.emit(BatteryState.CHARGING);
    fake.emit(BatteryState.FULL);
    fake.emit(BatteryState.UNPLUGGED);
    unsubscribe();

    expect(listener.mock.calls).toEqual([[true], [false]]);
    expect(fake.remove).toHaveBeenCalled();
  });

  it('stays quiet for a phone that was already charging', async () => {
    const fake = fakeBattery(BatteryState.CHARGING);
    const listener = jest.fn();
    createBatteryPowerSource(fake.battery).subscribe(listener);
    await flush();

    fake.emit(BatteryState.CHARGING);
    fake.emit(BatteryState.NOT_CHARGING);

    expect(listener).not.toHaveBeenCalled();
  });

  it('counts charging, full and paused charging as plugged in', () => {
    expect(isPluggedIn(BatteryState.CHARGING)).toBe(true);
    expect(isPluggedIn(BatteryState.FULL)).toBe(true);
    expect(isPluggedIn(BatteryState.NOT_CHARGING)).toBe(true);
    expect(isPluggedIn(BatteryState.UNPLUGGED)).toBe(false);
    expect(isPluggedIn(BatteryState.UNKNOWN)).toBe(false);
  });

  it('is a no-op where there is no battery API', async () => {
    const fake = fakeBattery(BatteryState.UNKNOWN);
    fake.battery.isAvailableAsync.mockRejectedValue(new Error('no battery'));
    fake.battery.addBatteryStateListener.mockImplementation(() => {
      throw new Error('no battery');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const source = createBatteryPowerSource(fake.battery);

    await expect(source.isAvailable()).resolves.toBe(false);
    expect(source.subscribe(jest.fn())).not.toThrow();
    warn.mockRestore();
  });

  it('getPowerSource returns one shared instance', () => {
    expect(getPowerSource()).toBe(getPowerSource());
  });
});
