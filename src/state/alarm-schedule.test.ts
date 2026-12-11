/**
 * @fileoverview Scheduling decisions on launch and on return to the foreground, the schedule each
 * change hands over, and the effect runner that talks to the platform.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { startSession } from '@/core/alarm/session';
import { alarmWith } from '@/core/alarm/test-utils';
import { MAX_RESUME_AGE_MS } from '@/services/alarm-platform-shared';
import type { Alarm } from '@/types/alarm.types';
import type { ScheduledRing } from '@/types/platform.types';
import {
  createEffectQueue,
  isUnfinishedSession,
  type ReconcileInput,
  reconcileAlarms,
  ringOptionsFor,
  runEffects,
  STALE_ALARM_MS,
  scheduleEffects,
} from './alarm-schedule';
import { appDataWithAlarms, fakePlatform } from './test-utils';

const MINUTE = 60_000;
/** 07:00 on 10 March 2026, London (GMT). */
const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
const BEFORE = new Date(2026, 2, 10, 6, 0).getTime();
const RING: ScheduledRing = {
  alarmId: 'a1',
  triggerAt: AT_SEVEN,
  module: 'blubbels',
  repeating: false,
  label: '',
};

const input = (patch: Partial<ReconcileInput> = {}): ReconcileInput => ({
  now: BEFORE,
  activeAlarmIds: [],
  ...patch,
});

const on = (triggerAt: number | null = AT_SEVEN, patch: Partial<Alarm> = {}) =>
  alarmWith({ enabled: true, triggerAt, ...patch });

/** The one alarm after reconcileAlarms. */
function reconciled(alarm: Alarm, patch: Partial<ReconcileInput> = {}): Alarm {
  return reconcileAlarms([alarm], input(patch))[0];
}

describe('reconcileAlarms', () => {
  it('returns the same list when nothing needs doing', () => {
    const alarms = [on(), alarmWith({ id: 'off', enabled: false })];

    expect(reconcileAlarms(alarms, input())).toBe(alarms);
  });

  it('leaves repeating alarms alone: their rings come from the clock', () => {
    const weekly = on(null, { repeatDays: [3] });

    expect(reconciled(weekly, { now: AT_SEVEN + 3 * STALE_ALARM_MS })).toBe(weekly);
  });

  it('moves a trigger when the time zone moved the wall clock', () => {
    // Stored while an hour ahead: 07:00 there is 06:00 here, so the wall-clock 07:00 is later.
    const stored = AT_SEVEN - 60 * MINUTE + 1;

    expect(reconciled(on(stored), { now: BEFORE - 30 * MINUTE }).triggerAt).toBe(AT_SEVEN);
  });

  it('moves a trigger across a daylight saving change (clocks go forward 29 March 2026)', () => {
    // Set on Saturday morning for Sunday 07:00 before the zone rules were known (one hour off).
    const sundaySeven = new Date(2026, 2, 29, 7, 0).getTime();
    const saturday = new Date(2026, 2, 28, 9, 0).getTime();

    expect(reconciled(on(sundaySeven + 60 * MINUTE), { now: saturday }).triggerAt).toBe(
      sundaySeven,
    );
  });

  it('keeps tonight in the repeated autumn hour (clocks go back 25 October 2026)', () => {
    // Set at 00:30 BST for 01:30: the second 01:30 (GMT) rings, as daemon.cpp chose.
    const half = { hours: 1, minutes: 30 };
    const secondHalfPastOne = Date.UTC(2026, 9, 25, 1, 30);
    const firstPass = Date.UTC(2026, 9, 25, 0, 35); // 01:35 BST, before the clocks go back
    const alarm = on(secondHalfPastOne, { time: half });

    expect(reconciled(alarm, { now: firstPass })).toBe(alarm);
  });

  it('makes a moved trigger due now while that alarm rings (the platform moved its ring)', () => {
    // Set an hour to the west: its 07:00 is 08:00 here, and the platform rang it at 07:00 here.
    const ringing = AT_SEVEN + 30 * 1000;
    const alarm = on(AT_SEVEN + 60 * MINUTE);

    expect(reconciled(alarm, { now: ringing, activeAlarmIds: ['a1'] }).triggerAt).toBe(ringing);
    expect(reconciled(alarm, { now: ringing, activeAlarmIds: [null] }).triggerAt).toBe(
      AT_SEVEN + 24 * 60 * MINUTE,
    );
  });

  it('gives a one-shot alarm that is on without a trigger time one', () => {
    expect(reconciled(on(null)).triggerAt).toBe(AT_SEVEN);
  });

  it('switches off a one-shot alarm well in the past when it is not ringing', () => {
    const later = AT_SEVEN + STALE_ALARM_MS + MINUTE;

    expect(reconciled(on(), { now: later })).toMatchObject({ enabled: false, triggerAt: null });
  });

  it('waits while the alarm is only just past (the platform may still ring it)', () => {
    const alarm = on();

    expect(reconciled(alarm, { now: AT_SEVEN + 5 * MINUTE })).toBe(alarm);
  });

  it('keeps the alarm whose ring is in progress, and expires the others', () => {
    const later = AT_SEVEN + 2 * STALE_ALARM_MS;
    const alarms = [on(), on(AT_SEVEN, { id: 'other' })];
    const result = reconcileAlarms(alarms, input({ now: later, activeAlarmIds: ['a1'] }));

    expect(result.map((alarm) => alarm.enabled)).toEqual([true, false]);
  });

  it('keeps every alarm while a ring of an unknown alarm is in progress', () => {
    const later = AT_SEVEN + 2 * STALE_ALARM_MS;
    const alarms = [on(), on(AT_SEVEN, { id: 'other' })];

    expect(reconcileAlarms(alarms, input({ now: later, activeAlarmIds: [null] }))).toBe(alarms);
  });
});

describe('scheduleEffects', () => {
  it('configures, then hands over the schedule of every alarm that is on', () => {
    const data = appDataWithAlarms([on(), alarmWith({ id: 'off', enabled: false })]);

    expect(scheduleEffects(data, BEFORE)).toEqual([
      { type: 'configure', options: ringOptionsFor(DEFAULT_SETTINGS) },
      { type: 'schedule', rings: [RING] },
    ]);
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
    const options = { volume: 0.5, vibrate: true, sound: 'classic' } as const;

    await runEffects(platform, [
      { type: 'configure', options },
      { type: 'schedule', rings: [RING] },
      { type: 'schedule', rings: [] },
    ]);

    expect(platform.calls).toEqual(['configure', 'schedule', 'schedule']);
    expect(platform.configure).toHaveBeenCalledWith(options);
    expect(platform.scheduleAlarms).toHaveBeenNthCalledWith(1, [RING]);
    expect(platform.scheduleAlarms).toHaveBeenNthCalledWith(2, []);
  });

  it('still schedules when configure fails', async () => {
    const platform = fakePlatform();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    platform.configure.mockRejectedValueOnce(new Error('no'));

    await runEffects(platform, [
      { type: 'configure', options: { volume: 1, vibrate: false, sound: 'classic' } },
      { type: 'schedule', rings: [RING] },
    ]);

    expect(platform.scheduleAlarms).toHaveBeenCalledWith([RING]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('createEffectQueue', () => {
  it('runs batches one after the other even when the platform is slow', async () => {
    const platform = fakePlatform();
    let release: () => void = () => undefined;
    platform.scheduleAlarms.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = () => {
            platform.calls.push('schedule');
            resolve();
          };
        }),
    );
    const queue = createEffectQueue(platform);

    void queue.run([{ type: 'schedule', rings: [RING] }]);
    const second = queue.run([{ type: 'configure', options: ringOptionsFor(DEFAULT_SETTINGS) }]);
    await Promise.resolve();
    release();
    await second;

    expect(platform.calls).toEqual(['schedule', 'configure']);
  });
});
