/**
 * @fileoverview Text the Home card shows that comes from the app data.
 */
import { MODULES } from '@/core/alarm/settings';
import { untilAlarmText } from '@/core/alarm/time';
import type { AlarmModuleId, AlarmState } from '@/types/alarm.types';

/** "Blubbels": the Alarm type row on the settings side of the card shows it. */
export function alarmTypeName(module: AlarmModuleId): string {
  return MODULES.find((info) => info.id === module)?.name ?? module;
}

/** "9 hours 36 minutes" while the alarm is on and scheduled, else null. */
export function untilTextFor(alarm: AlarmState, now: Date): string | null {
  if (!alarm.enabled || alarm.triggerAt === null) {
    return null;
  }
  return untilAlarmText(alarm.triggerAt, now.getTime());
}
