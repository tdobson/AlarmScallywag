/**
 * @fileoverview In-app alarm scheduling for the web and the fallback platform.
 *
 * Instead of one long setTimeout (which browsers throttle in background tabs and which knows
 * nothing about the computer sleeping), a 1 s interval compares the wall clock with the trigger
 * time. A late check still fires, unless the alarm was missed by more than MISSED_GRACE_MS (the
 * laptop slept through it), in which case it is dropped, as the Android boot receiver does.
 */
import type { AlarmKind } from '@/types/platform.types';

import { MISSED_GRACE_MS } from './alarm-platform-shared';

export interface PendingAlarm {
  triggerAt: number;
  kind: AlarmKind;
}

export interface PollingSchedulerOptions {
  now(): number;
  onFire(alarm: PendingAlarm): void;
  /** The alarm was found more than graceMs late and dropped. */
  onMissed?(alarm: PendingAlarm): void;
  /** Called whenever the pending alarm changes (to persist it). Not called for `initial`. */
  onChange?(pending: PendingAlarm | null): void;
  /** A pending alarm restored from storage. */
  initial?: PendingAlarm | null;
  intervalMs?: number;
  graceMs?: number;
}

export interface PollingScheduler {
  readonly pending: PendingAlarm | null;
  schedule(alarm: PendingAlarm): void;
  cancel(): void;
  /** Runs one check now (the interval calls this every intervalMs). */
  check(): void;
  dispose(): void;
}

const DEFAULT_INTERVAL_MS = 1000;

export function createPollingScheduler(options: PollingSchedulerOptions): PollingScheduler {
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const graceMs = options.graceMs ?? MISSED_GRACE_MS;
  let pending: PendingAlarm | null = options.initial ?? null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const syncTimer = () => {
    if (pending && timer === null) {
      timer = setInterval(check, intervalMs);
    } else if (!pending && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const setPending = (next: PendingAlarm | null) => {
    pending = next;
    options.onChange?.(next);
    syncTimer();
  };

  function check() {
    const due = pending;
    const now = options.now();
    if (!due || now < due.triggerAt) {
      return;
    }
    setPending(null);
    if (now - due.triggerAt <= graceMs) {
      options.onFire(due);
    } else {
      options.onMissed?.(due);
    }
  }

  syncTimer();

  return {
    get pending() {
      return pending;
    },
    schedule(alarm) {
      setPending({ triggerAt: alarm.triggerAt, kind: alarm.kind });
    },
    cancel() {
      setPending(null);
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
