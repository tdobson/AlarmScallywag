/**
 * @fileoverview Joins the hour and minute wheels of the settings face into one alarm time and
 * one "spinners moving" flag (AlarmSettings.qml waits for both spinners to stop).
 */
import { useCallback, useEffect, useRef } from 'react';
import type { AlarmTime } from '@/types/alarm.types';
import { useLatest } from './useLatest';

export interface SpinnerHandlers {
  onHourChange: (hours: number) => void;
  onMinuteChange: (minutes: number) => void;
  onHourMoving: (moving: boolean) => void;
  onMinuteMoving: (moving: boolean) => void;
}

/**
 * Joins the two wheels into one time. If both settle before the parent re-renders, the second
 * still sees the first one's new value, so no change is lost.
 */
export function useSpinnerHandlers(
  time: AlarmTime,
  onChangeTime: (time: AlarmTime) => void,
  onMovingChange: ((moving: boolean) => void) | undefined,
): SpinnerHandlers {
  const { hours, minutes } = time;
  const current = useRef<AlarmTime>({ hours, minutes });
  const moving = useRef({ hour: false, minute: false });
  const latest = useLatest({ onChangeTime, onMovingChange });

  useEffect(() => {
    current.current = { hours, minutes };
  }, [hours, minutes]);

  const setMoving = useCallback(
    (which: 'hour' | 'minute', value: boolean) => {
      const before = moving.current.hour || moving.current.minute;
      moving.current = { ...moving.current, [which]: value };
      const after = moving.current.hour || moving.current.minute;
      if (before !== after) {
        latest.current.onMovingChange?.(after);
      }
    },
    [latest],
  );

  const onHourChange = useCallback(
    (value: number) => {
      current.current = { ...current.current, hours: value };
      latest.current.onChangeTime(current.current);
    },
    [latest],
  );
  const onMinuteChange = useCallback(
    (value: number) => {
      current.current = { ...current.current, minutes: value };
      latest.current.onChangeTime(current.current);
    },
    [latest],
  );
  const onHourMoving = useCallback((value: boolean) => setMoving('hour', value), [setMoving]);
  const onMinuteMoving = useCallback((value: boolean) => setMoving('minute', value), [setMoving]);

  return { onHourChange, onMinuteChange, onHourMoving, onMinuteMoving };
}
