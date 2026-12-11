/**
 * @fileoverview The alarm session state machine: what happens while an alarm rings.
 * Merges Alarm, AlarmNormal, AlarmBlubbels, AlarmMovement (legacy/maemo/src/modules)
 * and the volume logic of Backend (legacy/maemo/src/backend.cpp). Pure: time comes in
 * on events, the caller turns audioOutput() into real sound. An event that changes
 * nothing returns the state it was given, so React can skip the render.
 *
 * Ported from EvilAlarm's src/modules/alarm.cpp, alarm_normal.cpp, alarm_blubbels.cpp,
 * alarm_movement.cpp and src/backend.cpp, Copyright (C) 2010-2011 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { BACKEND } from '@/constants/defaults';
import type {
  AlarmModuleId,
  AlarmSettings,
  AudioOutput,
  DismissReason,
  GameId,
  SessionEvent,
  SessionState,
} from '@/types/alarm.types';

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
/** Volumes are kept to this many steps per unit, so ten steps of 0.1 land exactly on 0 or 1. */
const VOLUME_PRECISION = 1000;

type Motion = Extract<SessionEvent, { type: 'motion' }>;

export interface StartOptions {
  test: boolean;
  /** The game this ring plays (see pickGame); only the game alarm uses it. */
  game?: GameId;
  /** The alarm that rang (Alarm.id); none for a test. */
  alarmId?: string | null;
}

/** A new ring of an alarm of type `module`, starting at `now`. */
export function startSession(
  module: AlarmModuleId,
  now: number,
  options: StartOptions,
): SessionState {
  return {
    module,
    alarmId: options.alarmId ?? null,
    game: options.game ?? 'blubbels',
    test: options.test,
    phase: 'ringing',
    startedAt: now,
    snoozeUntil: null,
    numSnooze: 0,
    volume: 1,
    playing: true,
    playingSince: now,
    lastActiveAt: now,
    lastMotion: null,
    gameOver: null,
    dismissReason: null,
  };
}

/* ---------- Backend: play, pause and volume (backend.cpp) ---------- */

/** Backend::play(). Starting the sound restarts the vibrator pattern. */
function play(state: SessionState, now: number): SessionState {
  return state.playing ? state : { ...state, playing: true, playingSince: now };
}

/** Backend::pause(). The volume is kept. */
function pause(state: SessionState): SessionState {
  return state.playing || state.playingSince !== null
    ? { ...state, playing: false, playingSince: null }
    : state;
}

/** Backend::setVolume(): at 0 the sound stops, turning it up starts it again, never above 1. */
function setVolume(state: SessionState, target: number, now: number): SessionState {
  const v = Math.round(target * VOLUME_PRECISION) / VOLUME_PRECISION;
  if (v <= 0) {
    const paused = pause(state);
    return paused.volume === 0 ? paused : { ...paused, volume: 0 };
  }
  const started = v > state.volume ? play(state, now) : state;
  const volume = Math.min(v, 1);
  return started.volume === volume ? started : { ...started, volume };
}

function volumeUp(state: SessionState, now: number): SessionState {
  return setVolume(state, state.volume + BACKEND.VOLUME_STEP, now);
}

function volumeDown(state: SessionState, now: number): SessionState {
  return setVolume(state, state.volume - BACKEND.VOLUME_STEP, now);
}

/** Sound (and vibration) is on: the backend plays and nothing has paused the ring. */
function isSounding(state: SessionState): boolean {
  return state.playing && state.phase === 'ringing';
}

/* ---------- Alarm lifecycle (alarm.cpp) ---------- */

/** Alarm::restart(): ring again at full volume, with the timeout counted from now. */
function restart(state: SessionState, now: number): SessionState {
  return {
    ...play(state, now),
    phase: 'ringing',
    startedAt: now,
    snoozeUntil: null,
    volume: 1,
    lastActiveAt: now,
    lastMotion: null,
  };
}

function dismiss(state: SessionState, reason: DismissReason): SessionState {
  return { ...pause(state), phase: 'dismissed', dismissReason: reason, snoozeUntil: null };
}

/** Blubbels and Normal show a Stop button; Movement closes itself (alarm_movement.cpp). */
function giveUp(state: SessionState): SessionState {
  return state.module === 'movement'
    ? dismiss(state, 'timeout')
    : { ...pause(state), phase: 'gaveUp' };
}

/** How long a ring lasts before it gives up (alarm_timeout), in ms. */
export function giveUpAfterMs(settings: AlarmSettings): number {
  return settings.alarmTimeoutMin * MS_PER_MINUTE;
}

function isTimedOut(state: SessionState, settings: AlarmSettings, now: number): boolean {
  return now - state.startedAt > giveUpAfterMs(settings);
}

function isInactive(state: SessionState, settings: AlarmSettings, now: number): boolean {
  return now - state.lastActiveAt > settings.inactivityTimeoutSec * MS_PER_SECOND;
}

/* ---------- Event handlers ---------- */

/** The once-a-second updateScreen(): snooze ends, the alarm gives up, Blubbels inactivity. */
function onTick(state: SessionState, settings: AlarmSettings, now: number): SessionState {
  if (state.phase === 'snoozing') {
    return state.snoozeUntil !== null && now >= state.snoozeUntil ? restart(state, now) : state;
  }
  if (state.phase !== 'ringing') {
    return state;
  }
  if (isTimedOut(state, settings, now)) {
    return giveUp(state);
  }
  if (state.module === 'blubbels' && isInactive(state, settings, now)) {
    return volumeUp(state, now);
  }
  return state;
}

/** AlarmBlubbels::onActivity(): a move pauses the sound. */
function onActivity(state: SessionState, now: number): SessionState {
  if (state.phase === 'dismissed') {
    return state;
  }
  return { ...pause(state), lastActiveAt: now };
}

function onSnooze(state: SessionState, settings: AlarmSettings, now: number): SessionState {
  if (!snoozeButton(state, settings).enabled) {
    return state;
  }
  return {
    ...pause(state),
    phase: 'snoozing',
    numSnooze: state.numSnooze + 1,
    snoozeUntil: now + settings.snoozeTimeMin * MS_PER_MINUTE,
  };
}

function onStop(state: SessionState, settings: AlarmSettings): SessionState {
  if (state.phase === 'dismissed' || !stopAllowed(state, settings)) {
    return state;
  }
  return dismiss(state, state.test ? 'test' : 'stopped');
}

/** AlarmBlubbels::checkScore(): a high enough score ends the alarm, whatever its phase. */
function onGameOver(state: SessionState, settings: AlarmSettings, score: number): SessionState {
  if (state.module !== 'blubbels' || state.phase === 'dismissed') {
    return state;
  }
  const needed = settings.blubbelsThreshold;
  const passed = score >= needed;
  const shown: SessionState = { ...state, gameOver: { score, needed, passed } };
  return passed ? dismiss(shown, 'score') : shown;
}

function onAckGameOver(state: SessionState): SessionState {
  return state.gameOver === null ? state : { ...state, gameOver: null };
}

function maxAxisDifference(a: { x: number; y: number; z: number }, b: Motion): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}

/** The volume part of AlarmMovement::accelUpdate(). Samples taken while vibrating count for nothing. */
function reactToMotion(
  state: SessionState,
  settings: AlarmSettings,
  sample: Motion,
  vibrating: boolean,
): SessionState {
  const { now } = sample;
  if (state.lastMotion === null) {
    return { ...state, lastActiveAt: now };
  }
  if (vibrating) {
    return state;
  }
  if (maxAxisDifference(state.lastMotion, sample) > settings.movementThreshold) {
    return { ...volumeDown(state, now), lastActiveAt: now };
  }
  return isInactive(state, settings, now) ? volumeUp(state, now) : state;
}

/** AlarmMovement::accelUpdate(): values in milli-g, every ACCELEROMETER_POLL_MS. */
function onMotion(state: SessionState, settings: AlarmSettings, sample: Motion): SessionState {
  if (state.module !== 'movement' || state.phase !== 'ringing') {
    return state;
  }
  if (isTimedOut(state, settings, sample.now)) {
    return dismiss(state, 'timeout');
  }
  const vibrating = isVibratingAt(state, settings, sample.now);
  const reacted = reactToMotion(state, settings, sample, vibrating);
  if (vibrating) {
    return reacted;
  }
  return { ...reacted, lastMotion: { x: sample.x, y: sample.y, z: sample.z } };
}

/** The bme "charger_connected" signal closes a Movement alarm when the setting allows it. */
function onCharger(state: SessionState, settings: AlarmSettings, connected: boolean): SessionState {
  const applies = state.module === 'movement' && settings.turnOffViaCharger && connected;
  return applies && state.phase !== 'dismissed' ? dismiss(state, 'charger') : state;
}

/**
 * Leaving the app stops the 1 s tick and the sensors (Android pauses JS timers), so nothing could
 * bring a paused or quietened ring back: it counts as inactivity at once, at full volume. A ring
 * already past its timeout gives up instead (the tick that would have done so may not come); the
 * native ring service gives up by itself for one that times out while the app is away.
 */
function onBackground(state: SessionState, settings: AlarmSettings, now: number): SessionState {
  if (state.phase !== 'ringing') {
    return state;
  }
  if (isTimedOut(state, settings, now)) {
    return giveUp(state);
  }
  if (state.playing && state.volume === 1) {
    return state;
  }
  return { ...play(state, now), volume: 1, lastMotion: null };
}

export function reduceSession(
  state: SessionState,
  event: SessionEvent,
  settings: AlarmSettings,
): SessionState {
  switch (event.type) {
    case 'tick':
      return onTick(state, settings, event.now);
    case 'activity':
      return onActivity(state, event.now);
    case 'snooze':
      return onSnooze(state, settings, event.now);
    case 'stop':
      return onStop(state, settings);
    case 'gameOver':
      return onGameOver(state, settings, event.score);
    case 'ackGameOver':
      return onAckGameOver(state);
    case 'motion':
      return onMotion(state, settings, event);
    case 'charger':
      return onCharger(state, settings, event.connected);
    case 'background':
      return onBackground(state, settings, event.now);
  }
}

/* ---------- Queries ---------- */

/** What the sound/vibration backend should do now. */
export function audioOutput(
  state: SessionState,
  settings: AlarmSettings,
  _now: number,
): AudioOutput {
  const playing = isSounding(state);
  return {
    playing,
    volume: (state.volume * settings.maxVolumePct) / 100,
    vibrate: settings.useVibration && playing,
  };
}

/** Seconds left on the snooze (when snoozing) or before the alarm gives up. Never negative. */
export function secondsRemaining(
  state: SessionState,
  settings: AlarmSettings,
  now: number,
): number {
  if (state.phase === 'snoozing' && state.snoozeUntil !== null) {
    return Math.max(0, Math.ceil((state.snoozeUntil - now) / MS_PER_SECOND));
  }
  const elapsed = Math.floor(Math.max(0, now - state.startedAt) / MS_PER_SECOND);
  return Math.max(0, settings.alarmTimeoutMin * 60 - elapsed);
}

export interface SnoozeButtonState {
  visible: boolean;
  enabled: boolean;
  /** "Snooze (0/1)" */
  label: string;
}

export function snoozeButton(state: SessionState, settings: AlarmSettings): SnoozeButtonState {
  const max = settings.numSnoozeMax;
  const visible = max > 0 && (state.phase === 'ringing' || state.phase === 'snoozing');
  return {
    visible,
    enabled: visible && state.phase === 'ringing' && state.numSnooze < max,
    label: `Snooze (${state.numSnooze}/${max})`,
  };
}

/** Whether a Stop / Close button may be shown right now. */
export function stopAllowed(state: SessionState, _settings: AlarmSettings): boolean {
  if (state.test) {
    return true;
  }
  switch (state.module) {
    case 'normal':
      return state.phase !== 'dismissed';
    case 'blubbels':
      return state.phase === 'gaveUp';
    case 'movement':
      return false;
  }
}

/** Movement module: is the phone's own vibrator shaking it right now (ignore those samples)? */
export function isVibratingAt(state: SessionState, settings: AlarmSettings, now: number): boolean {
  if (!settings.useVibration || !isSounding(state) || state.playingSince === null) {
    return false;
  }
  const elapsed = now - state.playingSince;
  if (elapsed < 0) {
    return false;
  }
  const cycle = BACKEND.VIBRATOR_ON_MS + BACKEND.VIBRATOR_OFF_MS;
  return elapsed % cycle < BACKEND.VIBRATOR_ON_MS + BACKEND.VIBRATOR_SETTLE_MS;
}
