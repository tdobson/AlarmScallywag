/**
 * @fileoverview Scheduling decisions on launch and on return to the foreground, and the effect
 * runner that talks to the platform.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { startSession } from '@/core/alarm/session';
import { MAX_RESUME_AGE_MS } from '@/services/alarm-platform-shared';
import {
  createEffectQueue,
  isUnfinishedSession,
  type ReconcileInput,
  reconcileAlarm,
  ringOptionsFor,
  runEffects,
  STALE_ALARM_MS,
} from './alarm-schedule';
import { appDataWith, fakePlatform } from './test-utils';

const MINUTE = 60_000;
const SEVEN = { hours: 7, minutes: 0 };
/** 07:00 on 10 March 2026, London (GMT). */
const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
const BEFORE = new Date(2026, 2, 10, 6, 0).getTime();

const input = (patch: Partial<ReconcileInput> = {}): ReconcileInput => ({
  now: BEFORE,
  ringing: false,
  sessionActive: false,
  launch: false,
  ...patch,
});

const on = (triggerAt: number | null = AT_SEVEN) =>
  appDataWith({ time: SEVEN, enabled: true, triggerAt });

describe('reconcileAlarm', () => {
  it('does nothing while the alarm is off', () => {
    expect(reconcileAlarm(appDataWith(), input({ launch: true }))).toBeNull();
  });

  it('leaves a future alarm that still matches its time alone', () => {
    expect(reconcileAlarm(on(), input())).toBeNull();
  });

  it('hands a future alarm to the platform again on launch', () => {
    expect(reconcileAlarm(on(), input({ launch: true }))).toEqual({
      type: 'rescheduleAlarm',
      triggerAt: AT_SEVEN,
    });
  });

  it('reschedules when the time zone moved the wall clock', () => {
    // Stored while an hour ahead: 07:00 there is 06:00 here, so the wall-clock 07:00 is later.
    const stored = AT_SEVEN - 60 * MINUTE + 1;
    const action = reconcileAlarm(on(stored), input({ now: BEFORE - 30 * MINUTE }));

    expect(action).toEqual({ type: 'rescheduleAlarm', triggerAt: AT_SEVEN });
  });

  it('reschedules across a daylight saving change (clocks go forward 29 March 2026)', () => {
    // Set on Saturday morning for Sunday 07:00 before the zone rules were known (one hour off).
    const sundaySeven = new Date(2026, 2, 29, 7, 0).getTime();
    const saturday = new Date(2026, 2, 28, 9, 0).getTime();
    const stale = sundaySeven + 60 * MINUTE;

    expect(reconcileAlarm(on(stale), input({ now: saturday }))).toEqual({
      type: 'rescheduleAlarm',
      triggerAt: sundaySeven,
    });
  });

  it('keeps tonight in the repeated autumn hour (clocks go back 25 October 2026)', () => {
    // Set at 00:30 BST for 01:30: the second 01:30 (GMT) rings, as daemon.cpp chose.
    const half = { hours: 1, minutes: 30 };
    const secondHalfPastOne = Date.UTC(2026, 9, 25, 1, 30);
    const firstPass = Date.UTC(2026, 9, 25, 0, 35); // 01:35 BST, before the clocks go back
    const data = appDataWith({ time: half, enabled: true, triggerAt: secondHalfPastOne });

    expect(reconcileAlarm(data, input({ now: firstPass }))).toBeNull();
    expect(reconcileAlarm(data, input({ now: firstPass, launch: true }))).toEqual({
      type: 'rescheduleAlarm',
      triggerAt: secondHalfPastOne,
    });
  });

  it('gives an alarm that is on without a trigger time one', () => {
    expect(reconcileAlarm(on(null), input())).toEqual({
      type: 'rescheduleAlarm',
      triggerAt: AT_SEVEN,
    });
  });

  it('switches off an alarm well in the past when nothing rings', () => {
    const later = AT_SEVEN + STALE_ALARM_MS + MINUTE;

    expect(reconcileAlarm(on(), input({ now: later }))).toEqual({ type: 'alarmExpired' });
  });

  it('waits while the alarm is only just past (the platform may still ring it)', () => {
    expect(reconcileAlarm(on(), input({ now: AT_SEVEN + 5 * MINUTE }))).toBeNull();
  });

  it('keeps the alarm while it rings or a session is unfinished (snoozing)', () => {
    const later = AT_SEVEN + 2 * STALE_ALARM_MS;

    expect(reconcileAlarm(on(), input({ now: later, ringing: true }))).toBeNull();
    expect(reconcileAlarm(on(), input({ now: later, sessionActive: true }))).toBeNull();
  });
});

describe('ringOptionsFor', () => {
  it('passes the sound, the volume and the timeout the native ring gives up after', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      maxVolumePct: 60,
      useVibration: true,
      sound: 'system' as const,
      alarmTimeoutMin: 45,
    };

    expect(ringOptionsFor(settings)).toEqual({
      volume: 0.6,
      vibrate: true,
      sound: 'system',
      timeoutMs: 45 * MINUTE,
    });
  });
});

describe('isUnfinishedSession', () => {
  const now = AT_SEVEN + 20 * MINUTE;

  it('counts a real ring that has not been dismissed', () => {
    const session = startSession('blubbels', AT_SEVEN, { test: false });

    expect(isUnfinishedSession(session, now)).toBe(true);
    expect(isUnfinishedSession({ ...session, phase: 'snoozing' }, now)).toBe(true);
  });

  it('ignores nothing, tests, dismissed rings and very old leftovers', () => {
    const real = startSession('normal', AT_SEVEN, { test: false });

    expect(isUnfinishedSession(null, now)).toBe(false);
    expect(isUnfinishedSession({ ...real, test: true }, now)).toBe(false);
    expect(isUnfinishedSession({ ...real, phase: 'dismissed' }, now)).toBe(false);
    expect(isUnfinishedSession(real, AT_SEVEN + MAX_RESUME_AGE_MS + 1)).toBe(false);
  });
});

describe('runEffects', () => {
  it('calls the platform in order', async () => {
    const platform = fakePlatform();
    const options = { volume: 0.5, vibrate: true, sound: 'scallywag' } as const;

    await runEffects(platform, [
      { type: 'configure', options },
      { type: 'schedule', triggerAt: AT_SEVEN },
      { type: 'cancel' },
    ]);

    expect(platform.calls).toEqual(['configure', 'schedule', 'cancel']);
    expect(platform.configure).toHaveBeenCalledWith(options);
    expect(platform.scheduleAlarm).toHaveBeenCalledWith(AT_SEVEN, 'alarm');
  });

  it('still schedules when configure fails', async () => {
    const platform = fakePlatform();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    platform.configure.mockRejectedValueOnce(new Error('no'));

    await runEffects(platform, [
      { type: 'configure', options: { volume: 1, vibrate: false, sound: 'scallywag' } },
      { type: 'schedule', triggerAt: AT_SEVEN },
    ]);

    expect(platform.scheduleAlarm).toHaveBeenCalledWith(AT_SEVEN, 'alarm');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('createEffectQueue', () => {
  it('runs batches one after the other even when the platform is slow', async () => {
    const platform = fakePlatform();
    let release: () => void = () => undefined;
    platform.scheduleAlarm.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = () => {
            platform.calls.push('schedule');
            resolve();
          };
        }),
    );
    const queue = createEffectQueue(platform);

    void queue.run([{ type: 'schedule', triggerAt: AT_SEVEN }]);
    const second = queue.run([{ type: 'cancel' }]);
    await Promise.resolve();
    release();
    await second;

    expect(platform.calls).toEqual(['schedule', 'cancel']);
  });
});
