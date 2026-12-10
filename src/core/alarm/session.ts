/**
 * @fileoverview The alarm session state machine: what happens while an alarm rings.
 * Merges Alarm, AlarmNormal, AlarmBlubbels, AlarmMovement (legacy/maemo/src/modules)
 * and the volume logic of Backend (legacy/maemo/src/backend.cpp). Pure: time comes in
 * on events, the caller turns audioOutput() into real sound.
 *
 * STUB: signatures are the contract.
 */
import type {
  AlarmModuleId,
  AlarmSettings,
  AudioOutput,
  SessionEvent,
  SessionState,
} from '@/types/alarm.types';

export function startSession(
  _module: AlarmModuleId,
  _now: number,
  _options: { test: boolean },
): SessionState {
  throw new Error('not implemented');
}

export function reduceSession(
  _state: SessionState,
  _event: SessionEvent,
  _settings: AlarmSettings,
): SessionState {
  throw new Error('not implemented');
}

/** What the sound/vibration backend should do now. */
export function audioOutput(
  _state: SessionState,
  _settings: AlarmSettings,
  _now: number,
): AudioOutput {
  throw new Error('not implemented');
}

/** Seconds left on the snooze (when snoozing) or before the alarm gives up. Never negative. */
export function secondsRemaining(
  _state: SessionState,
  _settings: AlarmSettings,
  _now: number,
): number {
  throw new Error('not implemented');
}

export interface SnoozeButtonState {
  visible: boolean;
  enabled: boolean;
  /** "Snooze (0/1)" */
  label: string;
}

export function snoozeButton(_state: SessionState, _settings: AlarmSettings): SnoozeButtonState {
  throw new Error('not implemented');
}

/** Whether a Stop / Close button may be shown right now. */
export function stopAllowed(_state: SessionState, _settings: AlarmSettings): boolean {
  throw new Error('not implemented');
}

/** Movement module: is the phone's own vibrator shaking it right now (ignore those samples)? */
export function isVibratingAt(
  _state: SessionState,
  _settings: AlarmSettings,
  _now: number,
): boolean {
  throw new Error('not implemented');
}
