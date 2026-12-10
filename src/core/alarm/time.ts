/**
 * @fileoverview Alarm time maths and the text the UI shows about time.
 * Ported from legacy/maemo/src/daemon.cpp and qml/AlarmSettings.qml (updateUntilAlarm).
 * STUB: signatures are the contract.
 */
import type { AlarmTime } from '@/types/alarm.types';

/** Epoch ms of the next occurrence: today if now (to the minute) is before it, else tomorrow. */
export function nextTriggerAt(_time: AlarmTime, _now: Date): number {
  throw new Error('not implemented');
}

/** The time that will actually ring (a time skipped by a DST change moves forward, as in the QML). */
export function effectiveAlarmTime(_time: AlarmTime, _now: Date): AlarmTime {
  throw new Error('not implemented');
}

/** "9 hours 36 minutes", "1 hour 1 minute", "36 minutes" (hours omitted when 0). */
export function untilAlarmText(_triggerAt: number, _now: number): string {
  throw new Error('not implemented');
}

/** "4 min, 59 s remaining", "Snooze: 9 min, 2 s remaining", "59 s remaining". */
export function remainingText(_seconds: number, _snoozing: boolean): string {
  throw new Error('not implemented');
}

/** "07:05" */
export function timeKey(_time: AlarmTime): string {
  throw new Error('not implemented');
}

/** Inverse of timeKey; null when malformed. */
export function parseTimeKey(_key: string): AlarmTime | null {
  throw new Error('not implemented');
}

/** Wall clock as on the N900: 24 hour "18:07". */
export function formatClock(_date: Date): string {
  throw new Error('not implemented');
}
