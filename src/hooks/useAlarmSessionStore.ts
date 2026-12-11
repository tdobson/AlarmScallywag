/**
 * @fileoverview The live alarm session behind AlarmSessionProvider: the current SessionState, and
 * everything that has to happen when it changes (save it, push the sound to the platform, schedule
 * a snooze, finish the alarm). Changes are applied synchronously through a ref, so several events
 * in one tick compose, and every side effect runs exactly once per transition.
 *
 * The pure rules (which ring starts a session, what a restored session becomes, the Stop of a
 * Movement alarm on a phone without a motion sensor) are exported for the tests.
 */
import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import { APP_NAME } from '@/constants/brand';
import { moduleForRing } from '@/core/alarm/alarms';
import { pickGame } from '@/core/alarm/games';
import { audioOutput, giveUpAfterMs, reduceSession, startSession } from '@/core/alarm/session';
import { MAX_RESUME_AGE_MS } from '@/services/alarm-platform-shared';
import { clearSession, saveSession } from '@/services/storage';
import type {
  Alarm,
  AlarmSettings,
  AudioOutput,
  SessionEvent,
  SessionState,
} from '@/types/alarm.types';
import type { AlarmPlatform, RingEvent, RingingState, RingSource } from '@/types/platform.types';
import type { SessionInput } from '@/types/state.types';

/** A stored session counts as this ring when it started no more than this before the ring. */
export const RING_MATCH_SLACK_MS = 60_000;

/** Adds the time to an event from the UI. */
export function stampEvent(event: SessionInput, now: number): SessionEvent {
  return { ...event, now } as SessionEvent;
}

/** Movement alarm, no motion sensor: the user could never quieten it, so Stop is allowed. */
export function canStopWithoutMotion(
  state: SessionState,
  motionAvailable: boolean | null,
): boolean {
  return state.module === 'movement' && motionAvailable === false && state.phase !== 'dismissed';
}

/** reduceSession, plus the Stop of a Movement alarm that has no motion sensor to work with. */
export function applyEvent(
  state: SessionState,
  event: SessionEvent,
  settings: AlarmSettings,
  motionAvailable: boolean | null,
): SessionState {
  if (event.type === 'stop' && !state.test && canStopWithoutMotion(state, motionAvailable)) {
    return {
      ...state,
      phase: 'dismissed',
      dismissReason: 'stopped',
      playing: false,
      playingSince: null,
      snoozeUntil: null,
    };
  }
  return reduceSession(state, event, settings);
}

/**
 * A snooze the platform has started ringing again at `startedAt`: the session restarts from that
 * moment, so its timeout and the vibrator pattern it expects match the platform's. null when the
 * session is not snoozing or the snooze is not due yet.
 */
function snoozeRung(
  state: SessionState,
  startedAt: number | null,
  settings: AlarmSettings,
): SessionState | null {
  const due = state.snoozeUntil !== null && startedAt !== null && startedAt >= state.snoozeUntil;
  if (state.phase !== 'snoozing' || !due || startedAt === null) {
    return null;
  }
  return reduceSession(state, { type: 'tick', now: startedAt }, settings);
}

/** A new session for a ring of `source`'s alarm (of its type), starting at `startedAt`. */
function newSession(
  source: RingSource,
  startedAt: number,
  test: boolean,
  settings: AlarmSettings,
  alarms: readonly Alarm[],
): SessionState {
  return startSession(moduleForRing(alarms, source, settings.defaultModule), startedAt, {
    test,
    game: pickGame(settings.games, startedAt),
    alarmId: test ? null : source.alarmId,
  });
}

/** A ring of another alarm than the session's: it takes over (the later alarm wins). */
function isOtherAlarm(current: SessionState, event: RingEvent): boolean {
  return event.kind === 'alarm' && event.alarmId !== null && event.alarmId !== current.alarmId;
}

/**
 * A ring of an alarm that started well after the session's ring: a later occurrence (a repeating
 * alarm a day on), not the ring the session is for. The same rule as a stored session on launch.
 */
function isLaterRing(current: SessionState, event: RingEvent): boolean {
  return event.kind === 'alarm' && current.startedAt < event.startedAt - RING_MATCH_SLACK_MS;
}

/**
 * The session for a ring the platform reports (onRing). The caller commits it as fresh, so its
 * output is pushed again. A real ring that is still going on (ringing,
 * snoozing or given up) keeps its session, but the platform has just restarted its sound and
 * vibrator: a due snooze restarts from the ring's startedAt, and a sounding ring follows the
 * restarted vibrator pattern. Anything else (no session, a test, a finished one, the ring of
 * another alarm, or a later ring of the same alarm) is replaced by a new session for the alarm that
 * rang, of that alarm's type.
 */
export function sessionForRing(
  current: SessionState | null,
  event: RingEvent,
  settings: AlarmSettings,
  alarms: readonly Alarm[],
): SessionState {
  if (
    current === null ||
    current.test ||
    current.phase === 'dismissed' ||
    isOtherAlarm(current, event) ||
    isLaterRing(current, event)
  ) {
    return newSession(event, event.startedAt, false, settings, alarms);
  }
  const restarted = snoozeRung(current, event.startedAt, settings);
  if (restarted !== null) {
    return restarted;
  }
  const sounding = current.phase === 'ringing' && current.playing;
  return sounding ? { ...current, playingSince: event.startedAt } : current;
}

function belongsToRing(stored: SessionState, ringing: RingingState): boolean {
  if (stored.phase === 'dismissed' || stored.test !== ringing.test) {
    return false;
  }
  const known = stored.alarmId !== null && ringing.alarmId !== null;
  if (known && stored.alarmId !== ringing.alarmId) {
    return false;
  }
  if (ringing.kind === 'snooze' || ringing.startedAt === null) {
    return true;
  }
  return stored.startedAt >= ringing.startedAt - RING_MATCH_SLACK_MS;
}

/**
 * What to show on launch, from the stored session and what the platform is doing:
 * - ringing: the stored session if it is this ring (same alarm; it keeps its snoozes and game;
 *   a snooze the platform has rung again restarts), else a new one for the alarm that rings;
 * - not ringing: only a snooze in progress survives (the platform rings again when it ends);
 *   a finished, stale or orphaned session is dropped.
 */
export function restoredSession(
  stored: SessionState | null,
  ringing: RingingState,
  settings: AlarmSettings,
  alarms: readonly Alarm[],
  now: number,
): SessionState | null {
  if (ringing.ringing) {
    if (stored !== null && belongsToRing(stored, ringing)) {
      return snoozeRung(stored, ringing.startedAt, settings) ?? stored;
    }
    return newSession(ringing, ringing.startedAt ?? now, ringing.test, settings, alarms);
  }
  const snoozing = stored !== null && stored.phase === 'snoozing' && !stored.test;
  return snoozing && now - stored.startedAt <= MAX_RESUME_AGE_MS ? stored : null;
}

/**
 * Whether a change is worth writing to storage. The last accelerometer sample, the time of the
 * last move and the vibrator start change up to five times a second and are not needed to pick
 * the ring up again, so they alone do not cause a save.
 */
export function saveNeeded(previous: SessionState | null, next: SessionState): boolean {
  if (previous === null) {
    return true;
  }
  const { lastMotion: _m, lastActiveAt: _a, playingSince: _p, ...rest } = next;
  const { lastMotion: _pm, lastActiveAt: _pa, playingSince: _pp, ...before } = previous;
  return (Object.keys(rest) as (keyof typeof rest)[]).some((key) => rest[key] !== before[key]);
}

function sameOutput(a: AudioOutput | null, b: AudioOutput): boolean {
  return a !== null && a.playing === b.playing && a.volume === b.volume && a.vibrate === b.vibrate;
}

/** Calls a platform method without letting a failure escape (the ring must go on). */
function attempt(what: string, call: () => Promise<void>): void {
  call().catch((error: unknown) => {
    console.warn(`${APP_NAME}: ${what} failed`, error);
  });
}

export interface SessionStoreDeps {
  platform: AlarmPlatform;
  settingsRef: RefObject<AlarmSettings>;
  /** actions.alarmFinished() of the app state. */
  onFinished: RefObject<(alarmId: string | null) => void>;
  now: () => number;
}

export interface SessionStore {
  session: SessionState | null;
  /** The latest session, also between a change and the next render. */
  sessionRef: RefObject<SessionState | null>;
  /**
   * Replace the session. `fresh`: it is a new (or restored) session, so its phase counts as just
   * entered and the platform output is pushed again. null forgets the stored session too.
   * `replaced`: the session `next` replaces when that is not the current one (the stored session
   * on launch); another ring taking over from it finishes it, as from the current one.
   */
  commit(next: SessionState | null, fresh?: boolean, replaced?: SessionState | null): void;
}

/** The alarm a session rings for, as the platform wants it. */
function sourceOf(state: SessionState): RingSource {
  return { alarmId: state.alarmId, module: state.module };
}

/** Restarted after a snooze: make sure the platform rings (a missed snooze, an app restart). */
function ensureRinging(platform: AlarmPlatform, settings: AlarmSettings, state: SessionState) {
  attempt('checking the ring', async () => {
    const ringing = await platform.getRingingState();
    if (!ringing.ringing) {
      const output = audioOutput(state, settings, 0);
      await platform.startRinging({
        volume: output.volume,
        vibrate: output.vibrate,
        sound: settings.sound,
        test: state.test,
        timeoutMs: giveUpAfterMs(settings),
        source: sourceOf(state),
      });
    }
  });
}

/** The platform side of entering a phase. */
function enterPhase(deps: SessionStoreDeps, previous: SessionState | null, next: SessionState) {
  const { platform } = deps;
  const settings = deps.settingsRef.current;
  switch (next.phase) {
    case 'snoozing':
      // A test must not replace the real alarm (the platform holds one): the tick restarts it.
      if (!next.test && next.snoozeUntil !== null) {
        const until = next.snoozeUntil;
        attempt('scheduling the snooze', () => platform.scheduleSnooze(until, sourceOf(next)));
      }
      return;
    case 'ringing':
      if (previous?.phase === 'snoozing') {
        ensureRinging(platform, settings, next);
      }
      return;
    case 'dismissed':
      attempt('stopping the ring', () => platform.stopRinging());
      if (!next.test) {
        attempt('cancelling the snooze', () => platform.cancelSnooze());
        deps.onFinished.current(next.alarmId);
      }
      return;
    case 'gaveUp':
      return;
  }
}

/**
 * Whether `next` is a new session, not `previous` carrying on: every change to a ring keeps its
 * startedAt, except a snooze that rings again, which keeps its snooze count (at least 1).
 */
function isNewRing(previous: SessionState, next: SessionState): boolean {
  return next.numSnooze === 0 && next.startedAt !== previous.startedAt;
}

/**
 * Whether `next` is another ring taking over from a real ring still in progress (see
 * sessionForRing): the ring of another alarm, or a later ring of the same one. The ring taken
 * over is then over without being dismissed. A test ring never takes over.
 */
export function takesOver(previous: SessionState, next: SessionState): boolean {
  return (
    !previous.test &&
    !next.test &&
    previous.phase !== 'dismissed' &&
    next !== previous &&
    (next.alarmId !== previous.alarmId || isNewRing(previous, next))
  );
}

/** The ring taken over is over: its snooze goes, and its alarm finishes (a one-shot goes off). */
function finishTakenOver(deps: SessionStoreDeps, previous: SessionState) {
  attempt('cancelling the snooze', () => deps.platform.cancelSnooze());
  deps.onFinished.current(previous.alarmId);
}

export function useAlarmSessionStore(deps: SessionStoreDeps): SessionStore {
  const [session, setSession] = useState<SessionState | null>(null);
  const sessionRef = useRef<SessionState | null>(null);
  const lastOutput = useRef<AudioOutput | null>(null);
  const depsRef = useRef(deps);
  depsRef.current = deps;
  // Saves and clears run one after the other, so a late save can never bring a closed one back.
  const storage = useRef<Promise<void>>(Promise.resolve());
  const persist = useCallback((write: () => Promise<void>) => {
    storage.current = storage.current.then(write, write);
  }, []);

  const pushOutput = useCallback((next: SessionState) => {
    const { platform, settingsRef, now } = depsRef.current;
    if (next.phase === 'dismissed') {
      return;
    }
    const output = audioOutput(next, settingsRef.current, now());
    if (sameOutput(lastOutput.current, output)) {
      return;
    }
    lastOutput.current = output;
    attempt('updating the ring', () => platform.updateRinging(output));
  }, []);

  /** Everything a new session state sets off: platform calls and the save. */
  const followUp = useCallback(
    (
      previous: SessionState | null,
      next: SessionState,
      fresh: boolean,
      ended: SessionState | null,
    ) => {
      if (fresh) {
        lastOutput.current = null;
      }
      if (ended !== null && takesOver(ended, next)) {
        finishTakenOver(depsRef.current, ended);
      }
      const before = fresh ? null : previous;
      if (before === null || before.phase !== next.phase) {
        enterPhase(depsRef.current, before, next);
      }
      pushOutput(next);
      if (saveNeeded(before, next)) {
        persist(() => saveSession(next));
      }
    },
    [pushOutput, persist],
  );

  const commit = useCallback(
    (next: SessionState | null, fresh = false, replaced: SessionState | null = null) => {
      const previous = sessionRef.current;
      if (next === previous && !fresh) {
        return;
      }
      sessionRef.current = next;
      setSession(next);
      if (next === null) {
        lastOutput.current = null;
        persist(clearSession);
        return;
      }
      followUp(previous, next, fresh, previous ?? replaced);
    },
    [followUp, persist],
  );

  return useMemo(() => ({ session, sessionRef, commit }), [session, commit]);
}
