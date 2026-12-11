/**
 * @fileoverview PowerSource for "Stop alarm when charger is plugged in", from expo-battery
 * (Android, iOS, and browsers with the Battery Status API).
 *
 * Like the original, which listened for the charger_connected signal, the listener only hears
 * changes: a phone that is already on the charger when the alarm rings does not stop it.
 * NOT_CHARGING counts as plugged in (Android reports it when charging is paused at a limit).
 */
import * as Battery from 'expo-battery';
import { APP_NAME } from '@/constants/brand';

import type { PowerSource } from '@/types/platform.types';

type BatteryApi = Pick<
  typeof Battery,
  'isAvailableAsync' | 'getBatteryStateAsync' | 'addBatteryStateListener'
>;

const PLUGGED_IN = new Set<Battery.BatteryState>([
  Battery.BatteryState.CHARGING,
  Battery.BatteryState.FULL,
  Battery.BatteryState.NOT_CHARGING,
]);

export function isPluggedIn(state: Battery.BatteryState): boolean {
  return PLUGGED_IN.has(state);
}

export function createBatteryPowerSource(battery: BatteryApi = Battery): PowerSource {
  return {
    async isAvailable() {
      try {
        return await battery.isAvailableAsync();
      } catch {
        return false;
      }
    },
    subscribe(listener) {
      let last: boolean | null = null;
      battery.getBatteryStateAsync().then(
        (state) => {
          last ??= isPluggedIn(state);
        },
        () => {},
      );
      try {
        const subscription = battery.addBatteryStateListener(({ batteryState }) => {
          const charging = isPluggedIn(batteryState);
          if (charging === last) {
            return;
          }
          last = charging;
          listener(charging);
        });
        return () => subscription.remove();
      } catch (error) {
        console.warn(`${APP_NAME}: no battery state`, error);
        return () => {};
      }
    },
  };
}

let instance: PowerSource | null = null;

/** The app-wide PowerSource (created on first use). */
export function getPowerSource(): PowerSource {
  instance ??= createBatteryPowerSource();
  return instance;
}
