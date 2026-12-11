/**
 * @fileoverview The pure rules behind the session provider: which ring starts a session, what a
 * stored session becomes on launch, and Stop for a Movement alarm without a motion sensor.
 */
import { alarmWith, MINUTE, ring, SECOND, settingsWith, T0 } from '@/core/alarm/test-utils';
import { MAX_RESUME_AGE_MS, NOT_RINGING } from '@/services/alarm-platform-shared';
import type { SessionState } from '@/types/alarm.types';
import type { RingingState, RingSource } from '@/types/platform.types';
import {
  applyEvent,
  canStopWithoutMotion,
  RING_MATCH_SLACK_MS,
  restoredSession,
  saveNeeded,
  sessionForRing,
  stampEvent,
  takesOver,
} from './useAlarmSessionStore';

const settings = settingsWith({ defaultModule: 'normal' });
const ALARMS = [alarmWith({ id: 'gym', module: 'movement' }), alarmWith({ id: 'work' })];
const UNKNOWN = { alarmId: null, module: null };

function ringingAt(
  startedAt: number,
  kind: 'alarm' | 'snooze' = 'alarm',
  test = false,
  source: RingSource = UNKNOWN,
) {
  return { ringing: true, startedAt, kind, test, ...source } satisfies RingingState;
}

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
  it('starts a session for the alarm that rang, of its type', () => {
    const event = { kind: 'alarm' as const, startedAt: T0, alarmId: 'gym', module: null };
    expect(sessionForRing(null, event, settings, ALARMS)).toMatchObject({
      module: 'movement',
      alarmId: 'gym',
      test: false,
    });
  });

  it('plays the type a deleted alarm was scheduled with', () => {
    const event = {
      kind: 'alarm' as const,
      startedAt: T0,
      alarmId: 'gone',
      module: 'blubbels' as const,
    };
    expect(sessionForRing(null, event, settings, ALARMS)).toMatchObject({
      module: 'blubbels',
      alarmId: 'gone',
    });
  });

  it('lets the ring of another alarm take over, but not a ring of an unknown alarm', () => {
    const current = { ...ring('normal'), alarmId: 'work' };
    const other = { kind: 'alarm' as const, startedAt: T0 + MINUTE, alarmId: 'gym', module: null };
    expect(sessionForRing(current, other, settings, ALARMS)).toMatchObject({
      alarmId: 'gym',
      module: 'movement',
      startedAt: T0 + MINUTE,
    });
    const unknown = { kind: 'alarm' as const, startedAt: T0 + MINUTE, ...UNKNOWN };
    expect(sessionForRing(current, unknown, settings, ALARMS).alarmId).toBe('work');
  });

  it('starts a session of the default type when the alarm is not known', () => {
    expect(
      sessionForRing(null, { kind: 'alarm' as const, startedAt: T0, ...UNKNOWN }, settings, ALARMS),
    ).toMatchObject({
      module: 'normal',
      startedAt: T0,
      test: false,
      phase: 'ringing',
    });
  });

  it('keeps a real ring that is still going on or given up, so its output is sent again', () => {
    const event = { kind: 'alarm' as const, startedAt: T0 + MINUTE, ...UNKNOWN };
    const paused: SessionState = { ...ring('blubbels'), playing: false, playingSince: null };
    expect(sessionForRing(paused, event, settings, ALARMS)).toBe(paused);
    const gaveUp: SessionState = { ...paused, phase: 'gaveUp' };
    expect(sessionForRing(gaveUp, event, settings, ALARMS)).toBe(gaveUp);
  });

  it('follows the vibrator pattern the platform restarted under a sounding ring', () => {
    const event = { kind: 'snooze' as const, startedAt: T0 + MINUTE, ...UNKNOWN };
    expect(sessionForRing(ring('movement'), event, settings, ALARMS)).toMatchObject({
      phase: 'ringing',
      startedAt: T0,
      playing: true,
      playingSince: T0 + MINUTE,
    });
  });

  it('restarts a snooze when the platform rings it, on the platform clock', () => {
    const until = T0 + 10 * MINUTE;
    const event = { kind: 'snooze' as const, startedAt: until + 300, ...UNKNOWN };
    expect(
      sessionForRing(snoozing(ring('blubbels'), until), event, settings, ALARMS),
    ).toMatchObject({
      phase: 'ringing',
      numSnooze: 1,
      startedAt: until + 300,
      playing: true,
      playingSince: until + 300,
      snoozeUntil: null,
    });
  });

  it('keeps a snooze that the platform rings before it is due', () => {
    const stored = snoozing(ring('blubbels'), T0 + 10 * MINUTE);
    const event = { kind: 'alarm' as const, startedAt: T0 + MINUTE, ...UNKNOWN };
    expect(sessionForRing(stored, event, settings, ALARMS)).toBe(stored);
  });

  it('starts afresh for a later ring of the same alarm, given up or still ringing', () => {
    const day = 24 * 60 * MINUTE;
    const event = { kind: 'alarm' as const, startedAt: T0 + day, alarmId: 'gym', module: null };
    const rang = { ...ring('normal'), alarmId: 'gym' };
    const gaveUp: SessionState = { ...rang, phase: 'gaveUp', playing: false, playingSince: null };
    for (const current of [gaveUp, rang]) {
      expect(sessionForRing(current, event, settings, ALARMS)).toMatchObject({
        alarmId: 'gym',
        module: 'movement',
        phase: 'ringing',
        playing: true,
        startedAt: T0 + day,
      });
    }
  });

  it('keeps the session for a ring of the same alarm that started with it', () => {
    const rang = { ...ring('normal'), alarmId: 'gym' };
    const event = {
      kind: 'alarm' as const,
      startedAt: T0 + RING_MATCH_SLACK_MS,
      alarmId: 'gym',
      module: null,
    };
    expect(sessionForRing(rang, event, settings, ALARMS).startedAt).toBe(T0);
  });

  it('replaces a test or a finished session', () => {
    const event = { kind: 'alarm' as const, startedAt: T0 + MINUTE, ...UNKNOWN };
    expect(sessionForRing(ring('normal', true), event, settings, ALARMS)?.test).toBe(false);
    const done: SessionState = { ...ring('normal'), phase: 'dismissed' };
    expect(sessionForRing(done, event, settings, ALARMS)?.startedAt).toBe(T0 + MINUTE);
  });
});

describe('restoredSession', () => {
  it('keeps the stored session of the ring in progress', () => {
    const stored = ring('blubbels');
    expect(restoredSession(stored, ringingAt(T0), settings, ALARMS, T0 + MINUTE)).toBe(stored);
    expect(restoredSession(stored, ringingAt(T0 + 2 * SECOND), settings, ALARMS, T0)).toBe(stored);
  });

  it('restarts a stored snooze that has gone off, from when the platform rang it', () => {
    const stored = snoozing(ring('blubbels'), T0 + MINUTE);
    const ringing = ringingAt(T0 + MINUTE + SECOND, 'snooze');
    expect(restoredSession(stored, ringing, settings, ALARMS, T0 + 2 * MINUTE)).toMatchObject({
      module: 'blubbels',
      phase: 'ringing',
      numSnooze: 1,
      startedAt: T0 + MINUTE + SECOND,
      playingSince: T0 + MINUTE + SECOND,
    });
  });

  it('keeps a stored snooze while the original ring is still held (snooze not due)', () => {
    const stored = snoozing(ring('blubbels'), T0 + 10 * MINUTE);
    expect(restoredSession(stored, ringingAt(T0), settings, ALARMS, T0 + MINUTE)).toBe(stored);
  });

  it('starts afresh when the stored session is older than the ring, finished, or a test', () => {
    const ringAt = T0 + RING_MATCH_SLACK_MS + 1;
    const fresh = restoredSession(ring('blubbels'), ringingAt(ringAt), settings, ALARMS, ringAt);
    expect(fresh).toMatchObject({ module: 'normal', startedAt: ringAt });

    const done: SessionState = { ...ring('blubbels'), phase: 'dismissed' };
    expect(restoredSession(done, ringingAt(T0), settings, ALARMS, T0)?.phase).toBe('ringing');
    expect(restoredSession(ring('blubbels', true), ringingAt(T0), settings, ALARMS, T0)?.test).toBe(
      false,
    );
  });

  it('starts afresh for a ring of another alarm than the stored session', () => {
    const stored = { ...ring('normal'), alarmId: 'work' };
    const ringing = ringingAt(T0, 'alarm', false, { alarmId: 'gym', module: 'movement' });
    expect(restoredSession(stored, ringing, settings, ALARMS, T0)).toMatchObject({
      alarmId: 'gym',
      module: 'movement',
    });
  });

  it('starts a test session for a test ring it has no record of', () => {
    expect(restoredSession(null, ringingAt(T0, 'alarm', true), settings, ALARMS, T0)?.test).toBe(
      true,
    );
  });

  it('keeps only a recent real snooze when nothing rings', () => {
    const stored = snoozing(ring('normal'), T0 + MINUTE);
    expect(restoredSession(stored, NOT_RINGING, settings, ALARMS, T0)).toBe(stored);
    expect(
      restoredSession(stored, NOT_RINGING, settings, ALARMS, T0 + MAX_RESUME_AGE_MS + 1),
    ).toBeNull();
    expect(restoredSession(ring('normal'), NOT_RINGING, settings, ALARMS, T0)).toBeNull();
    const test = snoozing(ring('normal', true), T0 + MINUTE);
    expect(restoredSession(test, NOT_RINGING, settings, ALARMS, T0)).toBeNull();
    expect(restoredSession(null, NOT_RINGING, settings, ALARMS, T0)).toBeNull();
  });
});

describe('takesOver', () => {
  const work = { ...ring('normal'), alarmId: 'work' };
  const gym = { ...ring('movement'), alarmId: 'gym' };

  it('is a real ring in progress replaced by the ring of another alarm', () => {
    expect(takesOver(work, gym)).toBe(true);
    expect(takesOver({ ...work, phase: 'snoozing', snoozeUntil: T0 + MINUTE }, gym)).toBe(true);
  });

  it('is a later ring of the same alarm', () => {
    const tomorrow = { ...work, startedAt: T0 + 24 * 60 * MINUTE };
    expect(takesOver({ ...work, phase: 'gaveUp', playing: false }, tomorrow)).toBe(true);
  });

  it('is not a snooze that rings again', () => {
    const snoozed = snoozing(work, T0 + 10 * MINUTE);
    const again = { ...snoozed, phase: 'ringing' as const, startedAt: T0 + 10 * MINUTE };
    expect(takesOver(snoozed, again)).toBe(false);
  });

  it('is not a ring that carries on, a test, or a finished ring', () => {
    expect(takesOver(work, { ...work, volume: 0.5 })).toBe(false);
    expect(takesOver(work, work)).toBe(false);
    expect(takesOver({ ...work, test: true }, gym)).toBe(false);
    expect(takesOver({ ...work, phase: 'dismissed' }, gym)).toBe(false);
  });

  it('is never a test ring, which is no alarm of the list', () => {
    expect(takesOver(work, { ...ring('normal', true), startedAt: T0 + MINUTE })).toBe(false);
  });
});

describe('Stop without a motion sensor', () => {
  const movement = settingsWith({ defaultModule: 'movement' });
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

describe('saveNeeded', () => {
  const ringing = ring('movement');

  it('skips the bookkeeping of every accelerometer sample and every tick', () => {
    const sample: SessionState = {
      ...ringing,
      lastMotion: { x: 1, y: 2, z: 3 },
      lastActiveAt: T0 + 1,
    };
    expect(saveNeeded(ringing, sample)).toBe(false);
    expect(saveNeeded(ringing, { ...ringing, playingSince: T0 + SECOND })).toBe(false);
  });

  it('saves what a restored session needs', () => {
    expect(saveNeeded(null, ringing)).toBe(true);
    expect(saveNeeded(ringing, { ...ringing, volume: 0.9 })).toBe(true);
    expect(saveNeeded(ringing, { ...ringing, playing: false })).toBe(true);
    expect(saveNeeded(ringing, snoozing(ringing, T0 + MINUTE))).toBe(true);
    const over = { ...ringing, gameOver: { score: 1, needed: 2, passed: false } };
    expect(saveNeeded(ringing, over)).toBe(true);
  });
});
