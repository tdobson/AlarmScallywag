/**
 * @fileoverview The web version of the big alarm time: the browser's own time input, drawn large
 * in the dark theme. A click opens the browser's picker where it has one (showPicker), otherwise
 * the input just takes focus; the keyboard edits it as any time input (Tab to it, type or use
 * the arrow keys). The browser writes the time in its locale's 12 or 24 hour format.
 */
import { type ChangeEvent, type FocusEvent, useEffect, useRef } from 'react';
import { paperTheme } from '@/constants/theme';
import { parseTimeKey, timeKey } from '@/core/alarm/time';
import type { TimePickerFieldProps } from './alarm-setup.types';

export type { TimePickerFieldProps } from './alarm-setup.types';

const CLASS_NAME = 'alarmscallywag-time-input';
const STYLE_ID = 'alarmscallywag-time-input-style';
const { colors } = paperTheme;
/** Paper's displayLarge, as the big time is drawn on Android. */
const DISPLAY = paperTheme.fonts.displayLarge;

/**
 * Rules inline styles cannot reach: the clock icon of Chromium's time input (a click anywhere
 * opens the picker), hover and the focus ring. The part being edited keeps the browser's own
 * highlight: Chromium does not let pages restyle it.
 */
const STYLE_SHEET = `
.${CLASS_NAME}::-webkit-calendar-picker-indicator { display: none; }
.${CLASS_NAME}::-webkit-datetime-edit { padding: 0; }
.${CLASS_NAME}:hover { background-color: ${colors.elevation.level2}; }
.${CLASS_NAME}:focus-visible { outline: 2px solid ${colors.primary}; outline-offset: 2px; }
`;

function ensureStyleSheet(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID) !== null) {
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE_SHEET;
  document.head.appendChild(style);
}

/** Opens the browser's time picker if it has one; Firefox and older browsers just focus. */
function openPicker(input: HTMLInputElement): void {
  if (typeof input.showPicker !== 'function') {
    return;
  }
  try {
    input.showPicker();
  } catch {
    // Not allowed here (no user gesture, or a cross-origin frame): the click still focuses it.
  }
}

function inputStyle(dimmed: boolean) {
  return {
    fontFamily: DISPLAY.fontFamily,
    fontSize: DISPLAY.fontSize,
    lineHeight: `${DISPLAY.lineHeight}px`,
    fontWeight: DISPLAY.fontWeight,
    letterSpacing: DISPLAY.letterSpacing,
    fontVariantNumeric: 'tabular-nums',
    color: dimmed ? colors.onSurfaceVariant : colors.onSurface,
    colorScheme: 'dark',
    backgroundColor: 'transparent',
    border: 'none',
    borderRadius: 28,
    padding: '8px 24px',
    margin: 0,
    cursor: 'pointer',
    textAlign: 'center',
    minWidth: 0,
    maxWidth: '100%',
  } as const;
}

export function TimePickerField({
  time,
  dimmed = false,
  onChange,
  testID = 'alarm-time',
}: TimePickerFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const value = timeKey(time);

  useEffect(ensureStyleSheet, []);

  // Uncontrolled, so a half-typed time is not snapped back; follow outside changes when idle.
  useEffect(() => {
    const input = ref.current;
    if (input !== null && document.activeElement !== input && input.value !== value) {
      input.value = value;
    }
  }, [value]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = parseTimeKey(event.target.value);
    if (picked !== null && timeKey(picked) !== value) {
      onChange(picked);
    }
  };

  // A cleared or half-typed time goes back to the alarm time when the input loses focus.
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (parseTimeKey(event.target.value) === null) {
      event.target.value = value;
    }
  };

  return (
    <input
      ref={ref}
      type="time"
      step={60}
      required
      defaultValue={value}
      className={CLASS_NAME}
      aria-label="Alarm time"
      data-testid={testID}
      onChange={handleChange}
      onBlur={handleBlur}
      onClick={(event) => openPicker(event.currentTarget)}
      style={inputStyle(dimmed)}
    />
  );
}
