/**
 * @fileoverview The arithmetic behind NumberDialog: typed text read as a whole number and checked
 * against the setting's range, and the steps of its plus and minus buttons.
 */
import type { NumberRange } from '@/constants/defaults';

export function clampToRange(value: number, range: NumberRange): number {
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

/** One step up (direction 1) or down (-1), kept inside the range. */
export function stepValue(value: number, direction: 1 | -1, range: NumberRange): number {
  return clampToRange(value + direction * range.step, range);
}

/** Typed text as a whole number, or null when it is not one. */
export function parseWholeNumber(text: string): number | null {
  const trimmed = text.trim();
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : null;
}

export interface NumberInputCheck {
  /** The number to save, or null when the text cannot be saved. */
  value: number | null;
  /** Why it cannot, as the dialog says it; null when it can. */
  error: string | null;
}

/** Typed text checked against the range: the number to save, or what to type instead. */
export function checkNumberInput(text: string, range: NumberRange): NumberInputCheck {
  const value = parseWholeNumber(text);
  if (value === null || value < range.min || value > range.max) {
    return { value: null, error: `Enter a whole number from ${range.min} to ${range.max}.` };
  }
  return { value, error: null };
}

/**
 * Where the plus (1) and minus (-1) buttons go from the typed text: one step from the typed
 * number brought into the range, or from `saved` when the text is not a number.
 */
export function stepFrom(
  text: string,
  direction: 1 | -1,
  range: NumberRange,
  saved: number,
): number {
  const typed = parseWholeNumber(text);
  return stepValue(clampToRange(typed ?? saved, range), direction, range);
}

/** "From 1 to 60", the hint under the field. */
export function rangeText(range: NumberRange): string {
  return `From ${range.min} to ${range.max}`;
}
