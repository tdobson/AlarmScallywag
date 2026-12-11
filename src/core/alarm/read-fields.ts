/**
 * @fileoverview Small readers for data of unknown shape (what comes out of storage): each one
 * returns a value of the right type, or the fallback, and never throws on its own.
 */
import type { NumberRange } from '@/constants/defaults';

export type Fields = Record<string, unknown>;

export function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asFields(value: unknown): Fields {
  return isFields(value) ? value : {};
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** A finite number rounded and clamped into the range, else the fallback. */
export function readInt(
  value: unknown,
  range: Pick<NumberRange, 'min' | 'max'>,
  fallback: number,
): number {
  if (!isFiniteNumber(value)) {
    return fallback;
  }
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

export function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function readChoice<T extends string>(
  value: unknown,
  choices: readonly T[],
  fallback: T,
): T {
  return choices.find((choice) => choice === value) ?? fallback;
}
