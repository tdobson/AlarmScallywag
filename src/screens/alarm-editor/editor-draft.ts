/**
 * @fileoverview The alarm the editor works on before it is saved: where it starts (an alarm of
 * the list, or a new one at the next whole hour of the default type) and what Save hands to the
 * app state. Cancel just drops it. Pure.
 */
import { newAlarmTime, sanitizeLabel } from '@/core/alarm/alarms';
import type { Alarm, AlarmModuleId, AlarmTime, Weekday } from '@/types/alarm.types';

/** The fields of an alarm the editor changes. */
export interface DraftFields {
  time: AlarmTime;
  repeatDays: Weekday[];
  module: AlarmModuleId;
  label: string;
}

export interface EditorDraft extends DraftFields {
  /** The alarm being edited, or null for a new one. */
  alarmId: string | null;
}

/** An alarm of the list as the editor starts it. */
export function draftOfAlarm(alarm: Alarm): EditorDraft {
  const { id, time, repeatDays, module, label } = alarm;
  return { alarmId: id, time: { ...time }, repeatDays: [...repeatDays], module, label };
}

/** A new alarm: at the next whole hour, once, of the default type, without a label. */
export function draftOfNewAlarm(module: AlarmModuleId, now: Date): EditorDraft {
  return { alarmId: null, time: newAlarmTime(now), repeatDays: [], module, label: '' };
}

/** The alarm `alarmId` names in the list as a draft, or a new alarm when there is no such alarm. */
export function startDraft(
  alarms: readonly Alarm[],
  alarmId: string | undefined,
  defaultModule: AlarmModuleId,
  now: Date,
): EditorDraft {
  const alarm = alarms.find((candidate) => candidate.id === alarmId);
  return alarm === undefined ? draftOfNewAlarm(defaultModule, now) : draftOfAlarm(alarm);
}

/**
 * What Save stores: the draft's fields with the label trimmed, and the alarm switched on, as
 * Samsung's and Google's clock apps do when an alarm is saved.
 */
export function savedFields(draft: DraftFields): DraftFields & { enabled: true } {
  return {
    time: draft.time,
    repeatDays: draft.repeatDays,
    module: draft.module,
    label: sanitizeLabel(draft.label.trim()),
    enabled: true,
  };
}
