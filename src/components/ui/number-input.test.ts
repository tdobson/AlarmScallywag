/**
 * @fileoverview Stepping and typed input for NumberStepper.
 */
import { clampToRange, parseNumberInput, stepValue } from './number-input';

const RANGE = { min: 10, max: 9999, step: 10 };

describe('stepValue', () => {
  it('adds or takes away one step', () => {
    expect(stepValue(500, 1, RANGE)).toBe(510);
    expect(stepValue(500, -1, RANGE)).toBe(490);
  });

  it('stops at the ends of the range', () => {
    expect(stepValue(9995, 1, RANGE)).toBe(9999);
    expect(stepValue(15, -1, RANGE)).toBe(10);
  });
});

describe('parseNumberInput', () => {
  it('reads a whole number and clamps it', () => {
    expect(parseNumberInput(' 750 ', RANGE)).toBe(750);
    expect(parseNumberInput('3', RANGE)).toBe(10);
    expect(parseNumberInput('123456', RANGE)).toBe(9999);
  });

  it('gives null for anything that is not a whole number', () => {
    expect(parseNumberInput('', RANGE)).toBeNull();
    expect(parseNumberInput('12.5', RANGE)).toBeNull();
    expect(parseNumberInput('ten', RANGE)).toBeNull();
  });
});

describe('clampToRange', () => {
  it('rounds to a whole number inside the range', () => {
    expect(clampToRange(42.6, RANGE)).toBe(43);
    expect(clampToRange(-5, RANGE)).toBe(10);
  });
});
