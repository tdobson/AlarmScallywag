/**
 * @fileoverview Tests for the Movement module (alarm_movement.cpp): accelerometer samples turn
 * the volume down, stillness turns it back up, the phone's own vibration is ignored, and the
 * charger can end the alarm. Also the backend vibrator pattern (backend.cpp).
 */
import type { AlarmModuleId, SessionEvent, SessionState } from '@/types/alarm.types';
import { isVibratingAt, reduceSession } from './session';
import { MINUTE, ring, run, SECOND, settingsWith, T0 } from './test-utils';

const DEFAULTS = settingsWith();
const VIBRATING = settingsWith({ useVibration: true });

function start(module: AlarmModuleId = 'movement'): SessionState {
  return ring(module);
}

function motion(now: number, x: number, y = 0, z = -1000): SessionEvent {
  return { type: 'motion', now, x, y, z };
}

/** Samples that alternate between two far apart positions, every 200 ms from `from`. */
function shaking(from: number, count: number): SessionEvent[] {
  return Array.from({ length: count }, (_, i) => motion(from + i * 200, i % 2 === 0 ? 500 : 0));
}

describe('motion: the first sample', () => {
  it('is stored and counts as activity without touching the volume', () => {
    const after = run(start(), [motion(T0 + 200, 10, 20, -990)]);

    expect(after).toMatchObject({
      lastMotion: { x: 10, y: 20, z: -990 },
      lastActiveAt: T0 + 200,
      volume: 1,
      playing: true,
    });
  });
});

describe('motion: moving the phone', () => {
  const settled = run(start(), [motion(T0, 0)]);

  it('turns the volume down one step when an axis moves more than the threshold', () => {
    const after = run(settled, [motion(T0 + 200, 51)]);

    expect(after).toMatchObject({ volume: 0.9, playing: true, lastActiveAt: T0 + 200 });
    expect(after.lastMotion).toEqual({ x: 51, y: 0, z: -1000 });
  });

  it('looks at the biggest change on any axis, in either direction', () => {
    expect(run(settled, [motion(T0 + 200, 0, -60, -1000)]).volume).toBe(0.9);
    expect(run(settled, [motion(T0 + 200, 0, 0, -940)]).volume).toBe(0.9);
  });

  it('ignores changes up to the threshold', () => {
    const after = run(settled, [motion(T0 + 200, 50, -50, -950)]);

    expect(after.volume).toBe(1);
    expect(after.lastActiveAt).toBe(T0);
    expect(after.lastMotion).toEqual({ x: 50, y: -50, z: -950 });
  });

  it('uses the configured threshold', () => {
    const settings = settingsWith({ movementThreshold: 500 });

    expect(run(settled, [motion(T0 + 200, 400)], settings).volume).toBe(1);
    expect(run(settled, [motion(T0 + 200, 501)], settings).volume).toBe(0.9);
  });

  it('silences the alarm after ten steps of movement', () => {
    const after = run(settled, shaking(T0 + 200, 10));

    expect(after).toMatchObject({ volume: 0, playing: false, playingSince: null });
  });

  it('keeps it silent while the movement goes on', () => {
    const after = run(settled, shaking(T0 + 200, 20));

    expect(after).toMatchObject({ volume: 0, playing: false });
  });
});

describe('motion: keeping still', () => {
  const quiet = run(start(), [motion(T0, 0), ...shaking(T0 + 200, 10)]);
  const lastMove = T0 + 200 + 9 * 200;

  it('stays quiet until inactivityTimeoutSec has passed', () => {
    const after = run(quiet, [motion(lastMove + 4 * SECOND, 0)]);

    expect(after.playing).toBe(false);
  });

  it('then turns the volume back up one step per sample', () => {
    const first = lastMove + 4 * SECOND + 200;
    const after = run(quiet, [motion(first, 0), motion(first + 200, 0)]);

    expect(after).toMatchObject({ playing: true, playingSince: first, volume: 0.2 });
  });

  it('never goes above full volume', () => {
    const settled = run(start(), [motion(T0, 0)]);
    const after = run(settled, [motion(T0 + 5 * SECOND, 0), motion(T0 + 6 * SECOND, 0)]);

    expect(after).toMatchObject({ volume: 1, playing: true, playingSince: T0 });
  });
});

describe('motion: ignored', () => {
  it('for other modules', () => {
    const state = start('blubbels');

    expect(reduceSession(state, motion(T0, 0), DEFAULTS)).toBe(state);
  });

  it('while snoozing', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);

    expect(reduceSession(snoozing, motion(T0 + SECOND, 0), DEFAULTS)).toBe(snoozing);
  });

  it('once dismissed', () => {
    const dismissed = run(start(), [{ type: 'charger', now: T0, connected: true }], {
      ...DEFAULTS,
      turnOffViaCharger: true,
    });

    expect(reduceSession(dismissed, motion(T0 + SECOND, 0), DEFAULTS)).toBe(dismissed);
  });
});

describe('motion: timeout', () => {
  it('closes the alarm when a sample arrives after alarmTimeoutMin', () => {
    const after = run(start(), [motion(T0 + 5 * MINUTE + 1, 0)]);

    expect(after).toMatchObject({ phase: 'dismissed', dismissReason: 'timeout', playing: false });
    expect(after.lastMotion).toBeNull();
  });

  it('is not reached before then', () => {
    expect(run(start(), [motion(T0 + 5 * MINUTE, 0)]).phase).toBe('ringing');
  });
});

describe('motion: the phone shaking itself', () => {
  // With vibration on, the vibrator runs from playingSince: 900 ms on, then 1000 ms off,
  // and the phone keeps shaking for 200 ms after it stops.
  const settled = run(start(), [motion(T0 + 1500, 0)], VIBRATING);

  it('ignores samples while the vibrator runs and does not store them', () => {
    const after = run(settled, [motion(T0 + 1900 + 500, 800)], VIBRATING);

    expect(after).toBe(settled);
  });

  it('ignores samples in the moment after the vibrator stops', () => {
    expect(run(settled, [motion(T0 + 1900 + 1099, 800)], VIBRATING)).toBe(settled);
  });

  it('reacts again once the phone is still', () => {
    const after = run(settled, [motion(T0 + 1900 + 1100, 800)], VIBRATING);

    expect(after.volume).toBe(0.9);
  });

  it('does not turn the volume up while vibrating', () => {
    // Silenced without vibration (so no sample is skipped), then vibration is switched on.
    const silenced = run(start(), [motion(T0, 0), ...shaking(T0 + 200, 10)]);
    const later = silenced.lastActiveAt + 10 * SECOND;
    const back = run(silenced, [motion(later, 0)], VIBRATING);

    expect(silenced.playing).toBe(false);
    expect(back).toMatchObject({ playing: true, playingSince: later, volume: 0.1 });
    expect(run(back, [motion(later + 200, 0)], VIBRATING).volume).toBe(0.1);
    expect(run(back, [motion(later + 1100, 0)], VIBRATING).volume).toBe(0.2);
  });

  it('notes the first sample as activity even while vibrating, but does not store it', () => {
    const after = run(start(), [motion(T0 + 100, 5)], VIBRATING);

    expect(after.lastActiveAt).toBe(T0 + 100);
    expect(after.lastMotion).toBeNull();
  });
});

describe('isVibratingAt', () => {
  const state = start();

  it('follows 900 ms on, 1000 ms off, with 200 ms of settling', () => {
    const at = (offset: number) => isVibratingAt(state, VIBRATING, T0 + offset);

    expect([at(0), at(899), at(1099), at(1100), at(1899)]).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect([at(1900), at(2999), at(3000), at(3800)]).toEqual([true, true, false, true]);
  });

  it('is false for a moment before the sound started (clock skew)', () => {
    expect(isVibratingAt(state, VIBRATING, T0 - 1)).toBe(false);
  });

  it('is never true without the vibration setting', () => {
    expect(isVibratingAt(state, DEFAULTS, T0)).toBe(false);
  });

  it('is never true while the sound is off', () => {
    const paused = run(start(), [motion(T0, 0), ...shaking(T0 + 200, 10)]);
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }]);

    expect(isVibratingAt(paused, VIBRATING, T0 + 1900)).toBe(false);
    expect(isVibratingAt(snoozing, VIBRATING, T0 + 1900)).toBe(false);
  });

  it('restarts the pattern when the sound comes back', () => {
    const snoozed = run(start(), [{ type: 'snooze', now: T0 }], VIBRATING);
    const wakeAt = T0 + 10 * MINUTE;
    const back = run(snoozed, [{ type: 'tick', now: wakeAt }], VIBRATING);

    expect(isVibratingAt(back, VIBRATING, wakeAt + 100)).toBe(true);
    expect(isVibratingAt(back, VIBRATING, wakeAt + 1500)).toBe(false);
  });
});

describe('charger', () => {
  const allowed = settingsWith({ turnOffViaCharger: true });

  it('plugging in ends the alarm when allowed', () => {
    const after = run(start(), [{ type: 'charger', now: T0, connected: true }], allowed);

    expect(after).toMatchObject({ phase: 'dismissed', dismissReason: 'charger', playing: false });
  });

  it('also ends a snooze', () => {
    const snoozing = run(start(), [{ type: 'snooze', now: T0 }], allowed);

    expect(run(snoozing, [{ type: 'charger', now: T0 + 1, connected: true }], allowed).phase).toBe(
      'dismissed',
    );
  });

  it('is ignored when unplugging, when not allowed, and for other modules', () => {
    const movement = start();
    const normal = start('normal');

    expect(reduceSession(movement, { type: 'charger', now: T0, connected: false }, allowed)).toBe(
      movement,
    );
    expect(reduceSession(movement, { type: 'charger', now: T0, connected: true }, DEFAULTS)).toBe(
      movement,
    );
    expect(reduceSession(normal, { type: 'charger', now: T0, connected: true }, allowed)).toBe(
      normal,
    );
  });
});
