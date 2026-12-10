/**
 * @fileoverview The pure rules behind the session provider: which ring starts a session, what a
 * stored session becomes on launch, and Stop for a Movement alarm without a motion sensor.
 */
import { MINUTE, ring, SECOND, settingsWith, T0 } from '@/core/alarm/test-utils';
import { MAX_RESUME_AGE_MS } from '@/services/alarm-platform-shared';
import type { SessionState } from '@/types/alarm.types';
import type { RingingState } from '@/types/platform.types';
import {
  applyEvent,
  canStopWithoutMotion,
  RING_MATCH_SLACK_MS,
  restoredSession,
  sessionForRing,
  stampEvent,
} from './useAlarmSessionStore';

const settings = settingsWith({ module: 'normal' });

function ringingAt(startedAt: number, kind: 'alarm' | 'snooze' = 'alarm', test = false) {
  return { ringing: true, startedAt, kind, test } satisfies RingingState;
}

const NOT_RINGING: RingingState = { ringing: false, startedAt: null, kind: null, test: false };

function snoozing(session: SessionState, until: number): SessionState {
  return { ...session, phase: 'snoozing', snoozeUntil: until, numSnooze: 1, playing: false };
}

describe('stampEvent', () => {
  it('adds the time', () => {
    expect(stampEvent({ type: 'gameOver', score: 10 }, 5)).toEqual({
      type: 'gameOver',
      score: 10,
      now: 5,
    });
  });
});

describe('sessionForRing', () => {
  it('starts a session for the current alarm type', () => {
    expect(sessionForRing(null, { kind: 'alarm', startedAt: T0 }, settings)).toMatchObject({
      module: 'normal',
      startedAt: T0,
      test: false,
      phase: 'ringing',
    });
  });

  it('keeps a real ring that is still going on, snoozing or given up', () => {
    const event = { kind: 'snooze' as const, startedAt: T0 + MINUTE };
    expect(sessionForRing(ring('blubbels'), event, settings)).toBeNull();
    expect(sessionForRing(snoozing(ring('blubbels'), T0 + MINUTE), event, settings)).toBeNull();
    expect(sessionForRing({ ...ring('blubbels'), phase: 'gaveUp' }, event, settings)).toBeNull();
  });

  it('replaces a test or a finished session', () => {
    const event = { kind: 'alarm' as const, startedAt: T0 + MINUTE };
    expect(sessionForRing(ring('normal', true), event, settings)?.test).toBe(false);
    const done: SessionState = { ...ring('normal'), phase: 'dismissed' };
    expect(sessionForRing(done, event, settings)?.startedAt).toBe(T0 + MINUTE);
  });
});

describe('restoredSession', () => {
  it('keeps the stored session of the ring in progress', () => {
    const stored = ring('blubbels');
    expect(restoredSession(stored, ringingAt(T0), settings, T0 + MINUTE)).toBe(stored);
    expect(restoredSession(stored, ringingAt(T0 + 2 * SECOND), settings, T0)).toBe(stored);
  });

  it('keeps a stored snooze when the snooze has gone off', () => {
    const stored = snoozing(ring('blubbels'), T0 + MINUTE);
    expect(restoredSession(stored, ringingAt(T0 + MINUTE, 'snooze'), settings, T0)).toBe(stored);
  });

  it('starts afresh when the stored session is older than the ring, finished, or a test', () => {
    const ringAt = T0 + RING_MATCH_SLACK_MS + 1;
    const fresh = restoredSession(ring('blubbels'), ringingAt(ringAt), settings, ringAt);
    expect(fresh).toMatchObject({ module: 'normal', startedAt: ringAt });

    const done: SessionState = { ...ring('blubbels'), phase: 'dismissed' };
    expect(restoredSession(done, ringingAt(T0), settings, T0)?.phase).toBe('ringing');
    expect(restoredSession(ring('blubbels', true), ringingAt(T0), settings, T0)?.test).toBe(false);
  });

  it('starts a test session for a test ring it has no record of', () => {
    expect(restoredSession(null, ringingAt(T0, 'alarm', true), settings, T0)?.test).toBe(true);
  });

  it('keeps only a recent real snooze when nothing rings', () => {
    const stored = snoozing(ring('normal'), T0 + MINUTE);
    expect(restoredSession(stored, NOT_RINGING, settings, T0)).toBe(stored);
    expect(restoredSession(stored, NOT_RINGING, settings, T0 + MAX_RESUME_AGE_MS + 1)).toBeNull();
    expect(restoredSession(ring('normal'), NOT_RINGING, settings, T0)).toBeNull();
    const test = snoozing(ring('normal', true), T0 + MINUTE);
    expect(restoredSession(test, NOT_RINGING, settings, T0)).toBeNull();
    expect(restoredSession(null, NOT_RINGING, settings, T0)).toBeNull();
  });
});

describe('Stop without a motion sensor', () => {
  const movement = settingsWith({ module: 'movement' });
  const stop = { type: 'stop' as const, now: T0 + SECOND };

  it('is allowed only for a Movement alarm whose sensor is known to be missing', () => {
    expect(canStopWithoutMotion(ring('movement'), false)).toBe(true);
    expect(canStopWithoutMotion(ring('movement'), null)).toBe(false);
    expect(canStopWithoutMotion(ring('movement'), true)).toBe(false);
    expect(canStopWithoutMotion(ring('normal'), false)).toBe(false);
  });

  it('dismisses the alarm as stopped', () => {
    expect(applyEvent(ring('movement'), stop, movement, false)).toMatchObject({
      phase: 'dismissed',
      dismissReason: 'stopped',
      playing: false,
    });
    expect(applyEvent(ring('movement'), stop, movement, true).phase).toBe('ringing');
  });

  it('leaves everything else to the session rules', () => {
    expect(applyEvent(ring('movement', true), stop, movement, false).dismissReason).toBe('test');
    expect(applyEvent(ring('normal'), stop, settings, null).dismissReason).toBe('stopped');
  });
});
