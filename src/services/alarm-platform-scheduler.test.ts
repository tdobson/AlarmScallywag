/**
 * @fileoverview The polling scheduler fires on the wall clock, survives clock jumps, and drops
 * alarms that were missed by too long.
 */
import { createPollingScheduler, type PendingAlarm } from './alarm-platform-scheduler';
import { MISSED_GRACE_MS } from './alarm-platform-shared';

const START = Date.UTC(2026, 11, 10, 6, 0, 0);

function setup(initial: PendingAlarm | null = null) {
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

  it('fires once the clock reaches the trigger time', () => {
    const { scheduler, onFire } = setup();

    scheduler.schedule({ triggerAt: START + 5000, kind: 'alarm' });
    jest.advanceTimersByTime(4000);
    expect(onFire).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);

    expect(onFire).toHaveBeenCalledWith({ triggerAt: START + 5000, kind: 'alarm' });
    expect(scheduler.pending).toBeNull();
    jest.advanceTimersByTime(10_000);
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it('fires late after the computer slept, within the grace period', () => {
    const { scheduler, onFire } = setup();

    scheduler.schedule({ triggerAt: START + 60_000, kind: 'snooze' });
    jest.setSystemTime(START + 60_000 + 5 * 60_000);
    jest.advanceTimersByTime(1000);

    expect(onFire).toHaveBeenCalledWith({ triggerAt: START + 60_000, kind: 'snooze' });
  });

  it('drops an alarm missed by more than the grace period', () => {
    const { scheduler, onFire, onMissed } = setup();

    scheduler.schedule({ triggerAt: START + 1000, kind: 'alarm' });
    jest.setSystemTime(START + 1000 + MISSED_GRACE_MS + 1);
    jest.advanceTimersByTime(1000);

    expect(onFire).not.toHaveBeenCalled();
    expect(onMissed).toHaveBeenCalledTimes(1);
    expect(scheduler.pending).toBeNull();
  });

  it('cancel stops a pending alarm and reports the change', () => {
    const { scheduler, onFire, onChange } = setup();

    scheduler.schedule({ triggerAt: START + 2000, kind: 'alarm' });
    scheduler.cancel();
    jest.advanceTimersByTime(5000);

    expect(onFire).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('scheduling again replaces the pending alarm', () => {
    const { scheduler, onFire } = setup();

    scheduler.schedule({ triggerAt: START + 2000, kind: 'alarm' });
    scheduler.schedule({ triggerAt: START + 9000, kind: 'snooze' });
    jest.advanceTimersByTime(3000);
    expect(onFire).not.toHaveBeenCalled();
    jest.advanceTimersByTime(6000);

    expect(onFire).toHaveBeenCalledWith({ triggerAt: START + 9000, kind: 'snooze' });
  });

  it('picks up an alarm restored from storage without reporting it as a change', () => {
    const { onFire, onChange } = setup({ triggerAt: START + 3000, kind: 'alarm' });

    expect(onChange).not.toHaveBeenCalled();
    jest.advanceTimersByTime(3000);

    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it('runs no timer while nothing is pending', () => {
    const { scheduler } = setup();

    expect(jest.getTimerCount()).toBe(0);
    scheduler.schedule({ triggerAt: START + 1000, kind: 'alarm' });
    expect(jest.getTimerCount()).toBe(1);
    scheduler.dispose();
    expect(jest.getTimerCount()).toBe(0);
  });
});
