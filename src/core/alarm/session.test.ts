/**
 * @fileoverview Tests for the alarm session state machine: starting, the sound output, the
 * once-a-second tick (snooze ends, giving up, Blubbels inactivity) and Blubbels moves
 * (alarm*.cpp, backend.cpp). Snooze, Stop and game over are in session-actions.test.ts,
 * the Movement module in session-movement.test.ts.
 */
import type { AlarmModuleId, SessionState } from '@/types/alarm.types';
import { audioOutput, reduceSession, startSession } from './session';
import { deepFreeze, MINUTE, ring, run, SECOND, settingsWith, T0 } from './test-utils';

const DEFAULTS = settingsWith();

function start(module: AlarmModuleId = 'blubbels', test = false): SessionState {
  return ring(module, test);
}

describe('startSession', () => {
  it('starts ringing at full volume', () => {
    expect(startSession('normal', T0, { test: false })).toEqual({
      module: 'normal',
      alarmId: null,
      game: 'blubbels',
      test: false,
      phase: 'ringing',
      startedAt: T0,
      snoozeUntil: null,
      numSnooze: 0,
      volume: 1,
      playing: true,
      playingSince: T0,
      lastActiveAt: T0,
      lastMotion: null,
      gameOver: null,
      dismissReason: null,
    });
  });

  it('remembers the alarm that rang', () => {
    expect(startSession('normal', T0, { test: false, alarmId: 'a7' }).alarmId).toBe('a7');
  });

  it('remembers the game the ring plays', () => {
    expect(startSession('blubbels', T0, { test: false, game: 'plop' }).game).toBe('plop');
  });

  it('remembers a test alarm', () => {
    expect(startSession('movement', T0, { test: true })).toMatchObject({
      module: 'movement',
      test: true,
    });
  });
});

describe('audioOutput', () => {
  it('plays at the session volume scaled by the maximum volume setting', () => {
    expect(audioOutput(start(), DEFAULTS, T0)).toEqual({
      playing: true,
      volume: 0.8,
      vibrate: false,
    });
  });

  it('vibrates while playing when vibration is on', () => {
    const settings = settingsWith({ useVibration: true, maxVolumePct: 50 });

    expect(audioOutput(start(), settings, T0)).toEqual({
      playing: true,
      volume: 0.5,
      vibrate: true,
    });
  });

  it('is silent and still while paused, snoozing or given up', () => {
    const settings = settingsWith({ useVibration: true });
    const paused = run(start(), [{ type: 'activity', now: T0 + SECOND }]);
    const snoozing = run(start(), [{ type: 'snooze', now: T0 + SECOND }]);
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);

    for (const state of [paused, snoozing, gaveUp]) {
      expect(audioOutput(state, settings, T0)).toMatchObject({ playing: false, vibrate: false });
    }
  });

  it('is silent outside the ringing phase even if the state says playing', () => {
    const odd = deepFreeze({ ...start(), phase: 'gaveUp' as const });

    expect(audioOutput(odd, DEFAULTS, T0).playing).toBe(false);
  });
});

describe('tick: snooze ends', () => {
  const snoozed = run(start(), [
    { type: 'activity', now: T0 + 10 * SECOND },
    { type: 'snooze', now: T0 + 20 * SECOND },
  ]);
  const wakeAt = T0 + 20 * SECOND + 10 * MINUTE;

  it('keeps snoozing until the snooze is over', () => {
    expect(reduceSession(snoozed, { type: 'tick', now: wakeAt - 1 }, DEFAULTS)).toBe(snoozed);
  });

  it('rings again at full volume when the snooze is over', () => {
    const after = run(snoozed, [{ type: 'tick', now: wakeAt }]);

    expect(after).toEqual({
      ...snoozed,
      phase: 'ringing',
      startedAt: wakeAt,
      snoozeUntil: null,
      volume: 1,
      playing: true,
      playingSince: wakeAt,
      lastActiveAt: wakeAt,
      lastMotion: null,
    });
  });

  it('does not time out while snoozing, however long the snooze', () => {
    const settings = settingsWith({ snoozeTimeMin: 60, alarmTimeoutMin: 1 });
    const longSnooze = run(start(), [{ type: 'snooze', now: T0 }], settings);

    expect(run(longSnooze, [{ type: 'tick', now: T0 + 59 * MINUTE }], settings).phase).toBe(
      'snoozing',
    );
  });
});

describe('tick: giving up after alarmTimeoutMin', () => {
  it('keeps ringing up to the timeout', () => {
    const state = start('normal');

    expect(reduceSession(state, { type: 'tick', now: T0 + 5 * MINUTE }, DEFAULTS)).toBe(state);
  });

  it.each<AlarmModuleId>(['blubbels', 'normal'])('%s gives up and goes quiet', (module) => {
    const after = run(start(module), [{ type: 'tick', now: T0 + 5 * MINUTE + 1 }]);

    expect(after).toMatchObject({ phase: 'gaveUp', playing: false, playingSince: null });
    expect(after.dismissReason).toBeNull();
  });

  it('movement closes itself instead', () => {
    const after = run(start('movement'), [{ type: 'tick', now: T0 + 5 * MINUTE + 1 }]);

    expect(after).toMatchObject({ phase: 'dismissed', dismissReason: 'timeout', playing: false });
  });

  it('uses the configured timeout', () => {
    const settings = settingsWith({ alarmTimeoutMin: 30 });

    expect(run(start(), [{ type: 'tick', now: T0 + 29 * MINUTE }], settings).phase).toBe('ringing');
    expect(run(start(), [{ type: 'tick', now: T0 + 31 * MINUTE }], settings).phase).toBe('gaveUp');
  });

  it('counts the timeout from the end of a snooze', () => {
    const wakeAt = T0 + 10 * MINUTE;
    const restarted = run(start(), [
      { type: 'snooze', now: T0 },
      { type: 'tick', now: wakeAt },
    ]);

    expect(run(restarted, [{ type: 'tick', now: wakeAt + 4 * MINUTE }]).phase).toBe('ringing');
    expect(run(restarted, [{ type: 'tick', now: wakeAt + 6 * MINUTE }]).phase).toBe('gaveUp');
  });

  it('does nothing more once given up', () => {
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);

    expect(reduceSession(gaveUp, { type: 'tick', now: T0 + 60 * MINUTE }, DEFAULTS)).toBe(gaveUp);
  });
});

describe('tick: Blubbels inactivity', () => {
  const moved = run(start(), [{ type: 'activity', now: T0 + 10 * SECOND }]);

  it('a move pauses the sound and keeps the volume', () => {
    expect(moved).toMatchObject({
      playing: false,
      playingSince: null,
      volume: 1,
      lastActiveAt: T0 + 10 * SECOND,
    });
  });

  it('stays quiet for inactivityTimeoutSec after a move', () => {
    expect(reduceSession(moved, { type: 'tick', now: T0 + 14 * SECOND }, DEFAULTS)).toBe(moved);
  });

  it('comes back at full volume after that', () => {
    const now = T0 + 14 * SECOND + 1;

    expect(run(moved, [{ type: 'tick', now }])).toMatchObject({
      playing: true,
      playingSince: now,
      volume: 1,
    });
  });

  it('keeps the vibration pattern going while it rings on', () => {
    const ringing = run(moved, [{ type: 'tick', now: T0 + 15 * SECOND }]);

    expect(reduceSession(ringing, { type: 'tick', now: T0 + 16 * SECOND }, DEFAULTS)).toBe(ringing);
  });

  it('comes back on the next tick when the inactivity timeout is zero', () => {
    const settings = settingsWith({ inactivityTimeoutSec: 0 });

    expect(run(moved, [{ type: 'tick', now: T0 + 10 * SECOND + 1 }], settings).playing).toBe(true);
  });

  it.each<AlarmModuleId>(['normal', 'movement'])('does not apply to %s', (module) => {
    const paused = run(start(module), [{ type: 'activity', now: T0 }]);

    expect(run(paused, [{ type: 'tick', now: T0 + 30 * SECOND }]).playing).toBe(false);
  });
});

describe('background: the app leaves the screen', () => {
  // The 1 s tick and the sensors stop with the app, so leaving counts as inactivity at once.
  it('brings a paused Blubbels alarm back at full volume', () => {
    const moved = run(start(), [{ type: 'activity', now: T0 + 10 * SECOND }]);
    const now = T0 + 11 * SECOND;

    expect(run(moved, [{ type: 'background', now }])).toMatchObject({
      playing: true,
      playingSince: now,
      volume: 1,
    });
  });

  it('turns a quietened Movement alarm all the way up and forgets the last sample', () => {
    const quiet = deepFreeze({
      ...start('movement'),
      volume: 0.3,
      lastMotion: { x: 0, y: 0, z: -1000 },
    });

    expect(run(quiet, [{ type: 'background', now: T0 + SECOND }])).toMatchObject({
      playing: true,
      playingSince: T0,
      volume: 1,
      lastMotion: null,
    });
  });

  it('changes nothing while it already rings at full volume', () => {
    const ringing = start('normal');

    expect(reduceSession(ringing, { type: 'background', now: T0 + SECOND }, DEFAULTS)).toBe(
      ringing,
    );
  });

  it('gives up instead when the ring is already past its timeout', () => {
    const moved = run(start(), [{ type: 'activity', now: T0 + 4 * MINUTE }]);
    const late = T0 + 5 * MINUTE + SECOND;

    expect(run(moved, [{ type: 'background', now: late }])).toMatchObject({
      phase: 'gaveUp',
      playing: false,
    });
    expect(run(start('normal'), [{ type: 'background', now: late }])).toMatchObject({
      phase: 'gaveUp',
      playing: false,
    });
    expect(run(start('movement'), [{ type: 'background', now: late }])).toMatchObject({
      phase: 'dismissed',
      dismissReason: 'timeout',
    });
  });

  it('leaves a snooze, a given-up alarm and a dismissed one alone', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const dismissed = run(start('normal'), [{ type: 'stop', now: T0 }]);

    for (const state of [snoozing, gaveUp, dismissed]) {
      expect(reduceSession(state, { type: 'background', now: T0 + 7 * MINUTE }, DEFAULTS)).toBe(
        state,
      );
    }
  });
});

describe('activity', () => {
  it('is remembered while snoozing', () => {
    const after = run(start(), [
      { type: 'snooze', now: T0 },
      { type: 'activity', now: T0 + MINUTE },
    ]);

    expect(after).toMatchObject({ phase: 'snoozing', playing: false, lastActiveAt: T0 + MINUTE });
  });

  it('is ignored once dismissed', () => {
    const dismissed = run(start('normal'), [{ type: 'stop', now: T0 }]);

    expect(reduceSession(dismissed, { type: 'activity', now: T0 + 1 }, DEFAULTS)).toBe(dismissed);
  });
});

describe('a Blubbels morning', () => {
  it('plays out as in the original', () => {
    const settings = settingsWith({ blubbelsThreshold: 300 });
    let state = start();

    state = run(state, [{ type: 'activity', now: T0 + 2 * SECOND }], settings);
    expect(audioOutput(state, settings, T0 + 2 * SECOND).playing).toBe(false);

    state = run(state, [{ type: 'tick', now: T0 + 7 * SECOND }], settings);
    expect(audioOutput(state, settings, T0 + 7 * SECOND).playing).toBe(true);

    state = run(state, [{ type: 'snooze', now: T0 + 8 * SECOND }], settings);
    state = run(state, [{ type: 'tick', now: T0 + 8 * SECOND + 10 * MINUTE }], settings);
    expect(state).toMatchObject({ phase: 'ringing', numSnooze: 1 });

    state = run(state, [{ type: 'gameOver', now: T0 + 11 * MINUTE, score: 250 }], settings);
    expect(state.gameOver?.passed).toBe(false);
    state = run(state, [{ type: 'ackGameOver', now: T0 + 11 * MINUTE }], settings);

    state = run(state, [{ type: 'gameOver', now: T0 + 12 * MINUTE, score: 310 }], settings);
    expect(state).toMatchObject({ phase: 'dismissed', dismissReason: 'score' });
    expect(audioOutput(state, settings, T0 + 12 * MINUTE).playing).toBe(false);
  });
});
