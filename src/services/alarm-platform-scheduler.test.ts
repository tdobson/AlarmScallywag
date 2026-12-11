/**
 * @fileoverview The polling scheduler fires the alarm schedule and the snooze on the wall clock,
 * survives clock jumps, rings once when several are due, keeps a due ring that a new schedule
 * leaves out, and drops rings that were missed by too long.
 */
import type { ScheduledRing } from '@/types/platform.types';
import {
  createPollingScheduler,
  type PendingAlarm,
  type PendingState,
} from './alarm-platform-scheduler';
import { MISSED_GRACE_MS } from './alarm-platform-shared';

const START = Date.UTC(2026, 11, 10, 6, 0, 0);

function ringAt(triggerAt: number, alarmId = 'a1'): ScheduledRing {
  return { alarmId, triggerAt, module: 'normal', repeating: false, label: '' };
}

function pendingAt(triggerAt: number, alarmId = 'a1'): PendingAlarm {
  return { triggerAt, kind: 'alarm', alarmId, module: 'normal' };
}

function snoozeAt(triggerAt: number): PendingAlarm {
  return { triggerAt, kind: 'snooze', alarmId: 'a1', module: 'normal' };
}

function setup(initial?: PendingState) {
  const onFire = jest.fn();
  const onMissed = jest.fn();
  const onChange = jest.fn();
  const scheduler = createPollingScheduler({
    now: () => Date.now(),
    onFire,
    onMissed,
    onChange,
    initial,
  });
  return { scheduler, onFire, onMissed, onChange };
}

describe('createPollingScheduler', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('fires each ring of the schedule once the clock reaches it, with its alarm', () => {
    const { scheduler, onFire } = setup();

    scheduler.setAlarms([ringAt(START + 5000, 'b'), ringAt(START + 2000, 'a')]);
    jest.advanceTimersByTime(1000);
    expect(onFire).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(onFire).toHaveBeenLastCalledWith(pendingAt(START + 2000, 'a'));
    jest.advanceTimersByTime(3000);

    expect(onFire).toHaveBeenLastCalledWith(pendingAt(START + 5000, 'b'));
    expect(scheduler.pending).toEqual({ alarms: [], snooze: null });
    jest.advanceTimersByTime(10_000);
    expect(onFire).toHaveBeenCalledTimes(2);
  });

  it('ignores rings that are not in the future', () => {
    const { scheduler, onFire } = setup();

    scheduler.setAlarms([ringAt(START - 1000), ringAt(START)]);
    jest.advanceTimersByTime(5000);

    expect(onFire).not.toHaveBeenCalled();
    expect(scheduler.pending.alarms).toEqual([]);
  });

  it('a new schedule replaces the old one', () => {
    const { scheduler, onFire } = setup();

    scheduler.setAlarms([ringAt(START + 2000, 'old')]);
    scheduler.setAlarms([ringAt(START + 9000, 'new')]);
    jest.advanceTimersByTime(3000);
    expect(onFire).not.toHaveBeenCalled();
    jest.advanceTimersByTime(6000);

    expect(onFire).toHaveBeenCalledWith(pendingAt(START + 9000, 'new'));
  });

  it('keeps a ring that is due but not fired yet when a new schedule leaves it out', () => {
    const { scheduler, onFire } = setup();

    scheduler.setAlarms([ringAt(START + 500, 'due')]);
    jest.setSystemTime(START + 700);
    scheduler.setAlarms([ringAt(START + 60_000, 'later')]);
    jest.advanceTimersByTime(1000);

    expect(onFire).toHaveBeenCalledWith(pendingAt(START + 500, 'due'));
    expect(scheduler.pending.alarms).toEqual([pendingAt(START + 60_000, 'later')]);
  });

  it('fires the snooze apart from the schedule, and a new schedule leaves it alone', () => {
    const { scheduler, onFire } = setup();

    scheduler.setSnooze(snoozeAt(START + 3000));
    scheduler.setAlarms([ringAt(START + 9000)]);
    jest.advanceTimersByTime(3000);

    expect(onFire).toHaveBeenCalledWith(snoozeAt(START + 3000));
    expect(scheduler.pending).toEqual({ alarms: [pendingAt(START + 9000)], snooze: null });
  });

  it('cancelling the snooze stops it and reports the change', () => {
    const { scheduler, onFire, onChange } = setup();

    scheduler.setSnooze(snoozeAt(START + 2000));
    scheduler.setSnooze(null);
    jest.advanceTimersByTime(5000);

    expect(onFire).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith({ alarms: [], snooze: null });
  });

  it('rings once when several are due together: the latest alarm wins over the snooze', () => {
    const { scheduler, onFire } = setup();

    scheduler.setSnooze(snoozeAt(START + 60_000));
    scheduler.setAlarms([ringAt(START + 30_000, 'early'), ringAt(START + 50_000, 'late')]);
    jest.setSystemTime(START + 70_000);
    jest.advanceTimersByTime(1000);

    expect(onFire).toHaveBeenCalledTimes(1);
    expect(onFire).toHaveBeenCalledWith(pendingAt(START + 50_000, 'late'));
    expect(scheduler.pending).toEqual({ alarms: [], snooze: null });
  });

  it('rings once for two alarms at the same minute, as the first of the list', () => {
    const { scheduler, onFire } = setup();

    scheduler.setAlarms([ringAt(START + 2000, 'first'), ringAt(START + 2000, 'second')]);
    jest.advanceTimersByTime(2000);

    expect(onFire).toHaveBeenCalledTimes(1);
    expect(onFire).toHaveBeenCalledWith(pendingAt(START + 2000, 'first'));
  });

  it('fires late after the computer slept, within the grace period', () => {
    const { scheduler, onFire } = setup();

    scheduler.setSnooze(snoozeAt(START + 60_000));
    jest.setSystemTime(START + 60_000 + 5 * 60_000);
    jest.advanceTimersByTime(1000);

    expect(onFire).toHaveBeenCalledWith(snoozeAt(START + 60_000));
  });

  it('drops a ring missed by more than the grace period', () => {
    const { scheduler, onFire, onMissed } = setup();

    scheduler.setAlarms([ringAt(START + 1000)]);
    jest.setSystemTime(START + 1000 + MISSED_GRACE_MS + 1);
    jest.advanceTimersByTime(1000);

    expect(onFire).not.toHaveBeenCalled();
    expect(onMissed).toHaveBeenCalledTimes(1);
    expect(scheduler.pending.alarms).toEqual([]);
  });

  it('picks up what was restored from storage without reporting it as a change', () => {
    const { onFire, onChange } = setup({ alarms: [pendingAt(START + 3000)], snooze: null });

    expect(onChange).not.toHaveBeenCalled();
    jest.advanceTimersByTime(3000);

    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it('runs no timer while nothing is pending', () => {
    const { scheduler } = setup();

    expect(jest.getTimerCount()).toBe(0);
    scheduler.setAlarms([ringAt(START + 1000)]);
    expect(jest.getTimerCount()).toBe(1);
    scheduler.setAlarms([]);
    expect(jest.getTimerCount()).toBe(0);
    scheduler.setSnooze(snoozeAt(START + 1000));
    scheduler.dispose();
    expect(jest.getTimerCount()).toBe(0);
  });
});
