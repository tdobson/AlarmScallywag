/**
 * @fileoverview Tests for what the person at the alarm can do and see: snooze, stop, the
 * Blubbels game over, the countdown and the state of the buttons (alarm*.cpp).
 */
import type { AlarmModuleId, SessionEvent, SessionState } from '@/types/alarm.types';
import { reduceSession, secondsRemaining, snoozeButton, stopAllowed } from './session';
import { MINUTE, ring, run, SECOND, settingsWith, T0 } from './test-utils';

const DEFAULTS = settingsWith();

function start(module: AlarmModuleId = 'blubbels', test = false): SessionState {
  return ring(module, test);
}

describe('snooze', () => {
  it('pauses for snoozeTimeMin and counts the snooze', () => {
    const after = run(start(), [{ type: 'snooze', now: T0 + 30 * SECOND }]);

    expect(after).toMatchObject({
      phase: 'snoozing',
      numSnooze: 1,
      playing: false,
      playingSince: null,
      snoozeUntil: T0 + 30 * SECOND + 10 * MINUTE,
    });
  });

  it('uses the configured snooze length', () => {
    const settings = settingsWith({ snoozeTimeMin: 3 });

    expect(run(start(), [{ type: 'snooze', now: T0 }], settings).snoozeUntil).toBe(T0 + 3 * MINUTE);
  });

  it('allows no more than numSnoozeMax snoozes', () => {
    const restarted = run(start(), [
      { type: 'snooze', now: T0 },
      { type: 'tick', now: T0 + 10 * MINUTE },
    ]);

    expect(reduceSession(restarted, { type: 'snooze', now: T0 + 11 * MINUTE }, DEFAULTS)).toBe(
      restarted,
    );
  });

  it('allows several snoozes when configured', () => {
    const settings = settingsWith({ numSnoozeMax: 3, snoozeTimeMin: 1 });
    const events: SessionEvent[] = [];
    for (let i = 0; i < 3; i++) {
      events.push({ type: 'snooze', now: T0 + i * 2 * MINUTE });
      events.push({ type: 'tick', now: T0 + (i * 2 + 1) * MINUTE });
    }
    const after = run(start(), events, settings);

    expect(after).toMatchObject({ phase: 'ringing', numSnooze: 3 });
    expect(reduceSession(after, { type: 'snooze', now: T0 + 7 * MINUTE }, settings)).toBe(after);
  });

  it('is refused when snooze is disabled, while snoozing, or after giving up', () => {
    const noSnooze = settingsWith({ numSnoozeMax: 0 });
    const ringing = start();
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }], settingsWith({ numSnoozeMax: 5 }));
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const snooze: SessionEvent = { type: 'snooze', now: T0 + 7 * MINUTE };

    expect(reduceSession(ringing, snooze, noSnooze)).toBe(ringing);
    expect(reduceSession(snoozing, snooze, settingsWith({ numSnoozeMax: 5 }))).toBe(snoozing);
    expect(reduceSession(gaveUp, snooze, DEFAULTS)).toBe(gaveUp);
  });
});

describe('stop', () => {
  const stop: SessionEvent = { type: 'stop', now: T0 + MINUTE };

  it('Normal can always be stopped, also while snoozing', () => {
    const snoozing = run(start('normal'), [{ type: 'snooze', now: T0 }]);

    for (const state of [start('normal'), snoozing]) {
      expect(run(state, [stop])).toMatchObject({
        phase: 'dismissed',
        dismissReason: 'stopped',
        playing: false,
        snoozeUntil: null,
      });
    }
  });

  it('Blubbels can only be stopped after it gives up', () => {
    const ringing = start('blubbels');
    const gaveUp = run(ringing, [{ type: 'tick', now: T0 + 6 * MINUTE }]);

    expect(reduceSession(ringing, stop, DEFAULTS)).toBe(ringing);
    expect(run(gaveUp, [stop])).toMatchObject({ phase: 'dismissed', dismissReason: 'stopped' });
  });

  it('Movement cannot be stopped', () => {
    const ringing = start('movement');

    expect(reduceSession(ringing, stop, DEFAULTS)).toBe(ringing);
  });

  it.each<AlarmModuleId>(['normal', 'blubbels', 'movement'])(
    'a test alarm of type %s can always be closed',
    (module) => {
      expect(run(start(module, true), [stop])).toMatchObject({
        phase: 'dismissed',
        dismissReason: 'test',
      });
    },
  );

  it('does nothing once dismissed', () => {
    const dismissed = run(start('normal', true), [stop]);

    expect(reduceSession(dismissed, stop, DEFAULTS)).toBe(dismissed);
  });
});

describe('gameOver', () => {
  it('a low score shows the result and keeps ringing', () => {
    const after = run(start(), [{ type: 'gameOver', now: T0, score: 499 }]);

    expect(after).toMatchObject({
      phase: 'ringing',
      playing: true,
      gameOver: { score: 499, needed: 500, passed: false },
    });
  });

  it('reaching the threshold turns the alarm off', () => {
    const after = run(start(), [{ type: 'gameOver', now: T0, score: 500 }]);

    expect(after).toMatchObject({
      phase: 'dismissed',
      dismissReason: 'score',
      playing: false,
      gameOver: { score: 500, needed: 500, passed: true },
    });
  });

  it('uses the configured threshold', () => {
    const settings = settingsWith({ blubbelsThreshold: 100 });

    expect(run(start(), [{ type: 'gameOver', now: T0, score: 120 }], settings).dismissReason).toBe(
      'score',
    );
  });

  it('a passing score also ends a snooze or a given up alarm', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const win: SessionEvent = { type: 'gameOver', now: T0 + 7 * MINUTE, score: 900 };

    expect(run(snoozing, [win]).dismissReason).toBe('score');
    expect(run(gaveUp, [win]).dismissReason).toBe('score');
  });

  it('a passing score in a test alarm is still a score', () => {
    expect(run(start('blubbels', true), [{ type: 'gameOver', now: T0, score: 500 }])).toMatchObject(
      { dismissReason: 'score' },
    );
  });

  it('is ignored for other modules and after dismissal', () => {
    const normal = start('normal');
    const done = run(start(), [{ type: 'gameOver', now: T0, score: 600 }]);
    const event: SessionEvent = { type: 'gameOver', now: T0, score: 50 };

    expect(reduceSession(normal, event, DEFAULTS)).toBe(normal);
    expect(reduceSession(done, event, DEFAULTS)).toBe(done);
  });

  it('ackGameOver clears the result', () => {
    const shown = run(start(), [{ type: 'gameOver', now: T0, score: 10 }]);

    expect(run(shown, [{ type: 'ackGameOver', now: T0 + 1 }]).gameOver).toBeNull();
  });

  it('ackGameOver with nothing to clear changes nothing', () => {
    const state = start();

    expect(reduceSession(state, { type: 'ackGameOver', now: T0 }, DEFAULTS)).toBe(state);
  });
});

describe('secondsRemaining', () => {
  it('counts down to the timeout while ringing', () => {
    const state = start();

    expect(secondsRemaining(state, DEFAULTS, T0)).toBe(300);
    expect(secondsRemaining(state, DEFAULTS, T0 + 1500)).toBe(299);
    expect(secondsRemaining(state, DEFAULTS, T0 + 5 * MINUTE)).toBe(0);
  });

  it('counts down to the end of the snooze while snoozing', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);

    expect(secondsRemaining(snoozing, DEFAULTS, T0)).toBe(600);
    expect(secondsRemaining(snoozing, DEFAULTS, T0 + 10 * MINUTE - 1500)).toBe(2);
  });

  it('is never negative', () => {
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);

    expect(secondsRemaining(gaveUp, DEFAULTS, T0 + 60 * MINUTE)).toBe(0);
    expect(secondsRemaining(snoozing, DEFAULTS, T0 + 60 * MINUTE)).toBe(0);
  });
});

describe('snoozeButton', () => {
  it('starts enabled with the count', () => {
    expect(snoozeButton(start(), DEFAULTS)).toEqual({
      visible: true,
      enabled: true,
      label: 'Snooze (0/1)',
    });
  });

  it('is disabled while snoozing and once the snoozes are used up', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);
    const restarted = run(snoozing, [{ type: 'tick', now: T0 + 10 * MINUTE }]);

    expect(snoozeButton(snoozing, DEFAULTS)).toEqual({
      visible: true,
      enabled: false,
      label: 'Snooze (1/1)',
    });
    expect(snoozeButton(restarted, DEFAULTS).enabled).toBe(false);
  });

  it('stays enabled while snoozes are left', () => {
    const settings = settingsWith({ numSnoozeMax: 3 });
    const restarted = run(
      start(),
      [
        { type: 'snooze', now: T0 },
        { type: 'tick', now: T0 + 10 * MINUTE },
      ],
      settings,
    );

    expect(snoozeButton(restarted, settings)).toEqual({
      visible: true,
      enabled: true,
      label: 'Snooze (1/3)',
    });
  });

  it('is hidden when snooze is disabled and after giving up or dismissal', () => {
    const gaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const dismissed = run(start('normal'), [{ type: 'stop', now: T0 }]);

    expect(snoozeButton(start(), settingsWith({ numSnoozeMax: 0 }))).toMatchObject({
      visible: false,
      enabled: false,
    });
    expect(snoozeButton(gaveUp, DEFAULTS).visible).toBe(false);
    expect(snoozeButton(dismissed, DEFAULTS).visible).toBe(false);
  });
});

describe('stopAllowed', () => {
  it('follows the rules of each module', () => {
    const blubbelsGaveUp = run(start(), [{ type: 'tick', now: T0 + 6 * MINUTE }]);
    const normalSnoozing = run(start('normal'), [{ type: 'snooze', now: T0 }]);
    const normalDone = run(start('normal'), [{ type: 'stop', now: T0 }]);

    expect(stopAllowed(start('normal'), DEFAULTS)).toBe(true);
    expect(stopAllowed(normalSnoozing, DEFAULTS)).toBe(true);
    expect(stopAllowed(normalDone, DEFAULTS)).toBe(false);
    expect(stopAllowed(start('blubbels'), DEFAULTS)).toBe(false);
    expect(stopAllowed(blubbelsGaveUp, DEFAULTS)).toBe(true);
    expect(stopAllowed(start('movement'), DEFAULTS)).toBe(false);
    expect(stopAllowed(start('movement', true), DEFAULTS)).toBe(true);
  });
});
