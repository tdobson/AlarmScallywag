/**
 * @fileoverview The text of Previous times: use counts and what a tap does.
 */
import { pickText, usedCount, usedText } from './history-text';

describe('usedCount', () => {
  it('reads the count of a time, 0 when it was never used', () => {
    const history = { used: { '06:45': 5 }, favorites: ['07:00'] };
    expect(usedCount(history, '06:45')).toBe(5);
    expect(usedCount(history, '07:00')).toBe(0);
    expect(usedCount(history, 'toString')).toBe(0);
  });
});

describe('usedText', () => {
  it('says how often a time was used', () => {
    expect(usedText(1)).toBe('Used once');
    expect(usedText(5)).toBe('Used 5 times');
  });

  it('says nothing for a time never used', () => {
    expect(usedText(0)).toBeUndefined();
  });
});

describe('pickText', () => {
  it('says a tap sets the alarm being edited, or switches on an alarm', () => {
    expect(pickText(true).help).toBe('Tap a time to use it for this alarm.');
    expect(pickText(false).help).toBe('Tap a time to switch on an alarm at that time.');
  });
});
