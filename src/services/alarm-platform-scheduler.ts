/**
 * @fileoverview In-app alarm scheduling for the web and the fallback platform: the alarm
 * schedule (every ring of every alarm that is on) and the snooze of the ring in progress.
 *
 * Instead of long setTimeouts (which browsers throttle in background tabs and which know nothing
 * about the computer sleeping), a 1 s interval compares the wall clock with the trigger times. A
 * late check still fires, unless the ring was missed by more than MISSED_GRACE_MS (the laptop
 * slept through it), in which case it is dropped, as the Android boot receiver does. Only one
 * ring starts per check: when several are due at once, the latest alarm wins over the snooze.
 */
import type { AlarmKind, RingSource, ScheduledRing } from '@/types/platform.types';

import { MISSED_GRACE_MS } from './alarm-platform-shared';

export interface PendingAlarm extends RingSource {
  triggerAt: number;
  kind: AlarmKind;
}

export interface PendingState {
  /** The alarm schedule, sorted by time. */
  alarms: PendingAlarm[];
  snooze: PendingAlarm | null;
}

export interface PollingSchedulerOptions {
  now(): number;
  onFire(alarm: PendingAlarm): void;
  /** The ring was found more than graceMs late and dropped. */
  onMissed?(alarm: PendingAlarm): void;
  /** Called whenever what is pending changes (to persist it). Not called for `initial`. */
  onChange?(pending: PendingState): void;
  /** What was pending, restored from storage. */
  initial?: PendingState;
  intervalMs?: number;
  graceMs?: number;
}

export interface PollingScheduler {
  readonly pending: PendingState;
  /**
   * Replace the alarm schedule. Rings not in the future are ignored; a pending one that is already
   * due but has not fired yet (the check runs once a second) is kept, so it still rings.
   */
  setAlarms(rings: readonly ScheduledRing[]): void;
  setSnooze(snooze: PendingAlarm | null): void;
  /** Runs one check now (the interval calls this every intervalMs). */
  check(): void;
  dispose(): void;
}

const DEFAULT_INTERVAL_MS = 1000;
const NOTHING: PendingState = { alarms: [], snooze: null };

function byTime(a: PendingAlarm, b: PendingAlarm): number {
  return a.triggerAt - b.triggerAt;
}

function toPending(ring: ScheduledRing): PendingAlarm {
  return { triggerAt: ring.triggerAt, kind: 'alarm', alarmId: ring.alarmId, module: ring.module };
}

/**
 * The latest of the rings, or null for none. Of two at the same time the first wins: that is the
 * earlier alarm of the list, as on Android.
 */
function latest(alarms: readonly PendingAlarm[]): PendingAlarm | null {
  return alarms.reduce<PendingAlarm | null>(
    (best, alarm) => (best === null || alarm.triggerAt > best.triggerAt ? alarm : best),
    null,
  );
}

export function createPollingScheduler(options: PollingSchedulerOptions): PollingScheduler {
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const graceMs = options.graceMs ?? MISSED_GRACE_MS;
  let pending: PendingState = options.initial ?? NOTHING;
  let timer: ReturnType<typeof setInterval> | null = null;

  const hasPending = () => pending.alarms.length > 0 || pending.snooze !== null;

  const syncTimer = () => {
    if (hasPending() && timer === null) {
      timer = setInterval(check, intervalMs);
    } else if (!hasPending() && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const setPending = (next: PendingState) => {
    pending = next;
    options.onChange?.(next);
    syncTimer();
  };

  /** Starts the ring that wins among the due ones; the rest are dropped. */
  const fire = (dueAlarms: PendingAlarm[], dueSnooze: PendingAlarm | null, now: number) => {
    const due = dueSnooze === null ? dueAlarms : [...dueAlarms, dueSnooze];
    const inGrace = due.filter((alarm) => now - alarm.triggerAt <= graceMs);
    for (const alarm of due) {
      if (!inGrace.includes(alarm)) {
        options.onMissed?.(alarm);
      }
    }
    const chosen = latest(inGrace.filter((alarm) => alarm !== dueSnooze)) ?? inGrace[0];
    if (chosen !== undefined) {
      options.onFire(chosen);
    }
  };

  function check() {
    const now = options.now();
    const dueAlarms = pending.alarms.filter((alarm) => alarm.triggerAt <= now);
    const snooze = pending.snooze;
    const dueSnooze = snooze !== null && snooze.triggerAt <= now ? snooze : null;
    if (dueAlarms.length === 0 && dueSnooze === null) {
      return;
    }
    setPending({
      alarms: pending.alarms.filter((alarm) => alarm.triggerAt > now),
      snooze: dueSnooze === null ? snooze : null,
    });
    fire(dueAlarms, dueSnooze, now);
  }

  syncTimer();

  return {
    get pending() {
      return pending;
    },
    setAlarms(rings) {
      const now = options.now();
      const dueNotFired = pending.alarms.filter((alarm) => alarm.triggerAt <= now);
      const future = rings.filter((ring) => ring.triggerAt > now).map(toPending);
      setPending({ ...pending, alarms: [...dueNotFired, ...future].sort(byTime) });
    },
    setSnooze(snooze) {
      setPending({ ...pending, snooze: snooze === null ? null : { ...snooze } });
    },
    check,
    dispose() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
