/**
 * @fileoverview Props shared by the native and web versions of the alarm time field.
 */
import type { AlarmTime } from '@/types/alarm.types';

export interface TimePickerFieldProps {
  time: AlarmTime;
  /** The phone's clock format, for the picker and for how the time is written. */
  uses24Hour: boolean;
  /** Draws the time dimmed (the alarm is off). */
  dimmed?: boolean;
  /** A new time was picked (not called when the picker is cancelled or keeps the same time). */
  onChange: (time: AlarmTime) => void;
  testID?: string;
}
