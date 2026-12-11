/**
 * @fileoverview The number dialog's arithmetic: reading typed text, checking it against the
 * range, and the plus and minus steps.
 */
import {
  checkNumberInput,
  clampToRange,
  parseWholeNumber,
  rangeText,
  stepFrom,
  stepValue,
} from './number-input';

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

describe('clampToRange', () => {
  it('rounds to a whole number inside the range', () => {
    expect(clampToRange(42.6, RANGE)).toBe(43);
    expect(clampToRange(-5, RANGE)).toBe(10);
    expect(clampToRange(123456, RANGE)).toBe(9999);
  });
});

describe('parseWholeNumber', () => {
  it('reads a whole number, with spaces around it', () => {
    expect(parseWholeNumber(' 750 ')).toBe(750);
    expect(parseWholeNumber('007')).toBe(7);
    expect(parseWholeNumber('-3')).toBe(-3);
  });

  it('gives null for anything that is not a whole number', () => {
    expect(parseWholeNumber('')).toBeNull();
    expect(parseWholeNumber('12.5')).toBeNull();
    expect(parseWholeNumber('ten')).toBeNull();
    expect(parseWholeNumber('1e3')).toBeNull();
  });
});

describe('checkNumberInput', () => {
  it('takes a whole number inside the range', () => {
    expect(checkNumberInput('750', RANGE)).toEqual({ value: 750, error: null });
    expect(checkNumberInput('10', RANGE)).toEqual({ value: 10, error: null });
    expect(checkNumberInput('9999', RANGE)).toEqual({ value: 9999, error: null });
  });

  it('says what to type when the number is outside the range', () => {
    const error = 'Enter a whole number from 10 to 9999.';
    expect(checkNumberInput('3', RANGE)).toEqual({ value: null, error });
    expect(checkNumberInput('10000', RANGE)).toEqual({ value: null, error });
  });

  it('says the same when the text is not a whole number', () => {
    const error = 'Enter a whole number from 10 to 9999.';
    expect(checkNumberInput('', RANGE)).toEqual({ value: null, error });
    expect(checkNumberInput('5.5', RANGE)).toEqual({ value: null, error });
  });
});

describe('stepFrom', () => {
  it('steps from the typed number, kept inside the range', () => {
    expect(stepFrom('750', 1, RANGE, 500)).toBe(760);
    expect(stepFrom('3', 1, RANGE, 500)).toBe(20);
    expect(stepFrom('20000', -1, RANGE, 500)).toBe(9989);
  });

  it('steps from the saved value when the text is not a number', () => {
    expect(stepFrom('', 1, RANGE, 500)).toBe(510);
    expect(stepFrom('abc', -1, RANGE, 500)).toBe(490);
  });
});

describe('rangeText', () => {
  it('names the ends of the range', () => {
    expect(rangeText(RANGE)).toBe('From 10 to 9999');
  });
});
