/**
 * @fileoverview The arithmetic behind NumberStepper: stepping and typed input, clamped to a range.
 */

export interface StepperRange {
  min: number;
  max: number;
  step: number;
}

export function clampToRange(value: number, range: StepperRange): number {
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

/** One step up (direction 1) or down (-1), kept inside the range. */
export function stepValue(value: number, direction: 1 | -1, range: StepperRange): number {
  return clampToRange(value + direction * range.step, range);
}

/** Typed text as a whole number inside the range, or null when it is not a number. */
export function parseNumberInput(text: string, range: StepperRange): number | null {
  const trimmed = text.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  return clampToRange(Number(trimmed), range);
}
