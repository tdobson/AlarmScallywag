/**
 * @fileoverview Text the Home card shows that comes from the app data.
 */
import { upcomingTrigger } from '@/core/alarm/schedule';
import { MODULES } from '@/core/alarm/settings';
import { untilAlarmText } from '@/core/alarm/time';
import type { Alarm, AlarmModuleId } from '@/types/alarm.types';

/** "Blubbels": the Alarm type row on the settings side of the card shows it. */
export function alarmTypeName(module: AlarmModuleId): string {
  return MODULES.find((info) => info.id === module)?.name ?? module;
}

/** "9 hours 36 minutes" until the alarm's next ring while it is on, else null. */
export function untilTextFor(alarm: Alarm, now: Date): string | null {
  const triggerAt = upcomingTrigger(alarm, now.getTime());
  return triggerAt === null ? null : untilAlarmText(triggerAt, now.getTime());
}
