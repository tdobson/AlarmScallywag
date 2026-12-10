/**
 * @fileoverview What the Ring screen says and where Stop goes.
 */
import { MINUTE, ring, SECOND, settingsWith, T0 } from '@/core/alarm/test-utils';
import type { SessionState } from '@/types/alarm.types';
import { closesByItself, gaveUpNote, ringRemaining, ringTitle, stopPlacement } from './ring-text';

const settings = settingsWith();

function withPhase(session: SessionState, phase: SessionState['phase']): SessionState {
  return { ...session, phase, snoozeUntil: phase === 'snoozing' ? T0 + MINUTE : null };
}

describe('ringTitle and ringRemaining', () => {
  it('follow the phase', () => {
    expect(ringTitle(ring('normal'))).toBe('Alarm');
    expect(ringTitle(withPhase(ring('normal'), 'snoozing'))).toBe('Snoozing');
    expect(ringTitle(withPhase(ring('normal'), 'gaveUp'))).toBe('Alarm');
    expect(ringTitle(withPhase(ring('normal'), 'dismissed'))).toBe('Alarm off');
  });

  it('count down to the timeout or the end of the snooze', () => {
    expect(ringRemaining(ring('normal'), settings, T0 + 61 * SECOND)).toBe('3 min, 59 s remaining');
    expect(ringRemaining(withPhase(ring('normal'), 'snoozing'), settings, T0)).toBe(
      'Snooze: 1 min, 0 s remaining',
    );
    expect(ringRemaining(withPhase(ring('normal'), 'gaveUp'), settings, T0)).toBe('');
  });

  it('says how long the alarm rang before giving up', () => {
    expect(gaveUpNote(settingsWith({ alarmTimeoutMin: 1 }))).toBe(
      'The alarm gave up after 1 minute. Press Stop to turn it off.',
    );
  });
});

describe('stopPlacement', () => {
  it('puts a big Stop in the body of a Normal alarm', () => {
    expect(stopPlacement(ring('normal'), settings, null)).toBe('body');
    expect(stopPlacement(withPhase(ring('normal'), 'dismissed'), settings, null)).toBe('none');
  });

  it('puts Stop in the header of a Blubbels alarm once it gave up, or for a test', () => {
    expect(stopPlacement(ring('blubbels'), settings, null)).toBe('none');
    expect(stopPlacement(withPhase(ring('blubbels'), 'gaveUp'), settings, null)).toBe('header');
    expect(stopPlacement(ring('blubbels', true), settings, null)).toBe('header');
  });

  it('gives a Movement alarm Stop only without a sensor (or as a test)', () => {
    expect(stopPlacement(ring('movement'), settings, true)).toBe('none');
    expect(stopPlacement(ring('movement'), settings, false)).toBe('body');
    expect(stopPlacement(ring('movement', true), settings, true)).toBe('header');
  });
});

describe('closesByItself', () => {
  it('is true for a dismissed session, except a Blubbels win', () => {
    expect(closesByItself(ring('normal'))).toBe(false);
    const stopped: SessionState = {
      ...ring('normal'),
      phase: 'dismissed',
      dismissReason: 'stopped',
    };
    expect(closesByItself(stopped)).toBe(true);
    const won: SessionState = { ...ring('blubbels'), phase: 'dismissed', dismissReason: 'score' };
    expect(closesByItself(won)).toBe(false);
    expect(closesByItself({ ...won, dismissReason: 'test' })).toBe(true);
  });
});
