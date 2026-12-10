/**
 * @fileoverview Tests for the alarm history and favourites (alarmhistory.cpp and
 * mainwindow.cpp setEvilAlarm/unsetEvilAlarm).
 */
import { NUM_HISTORY_ITEMS } from '@/constants/defaults';
import type { AlarmHistory } from '@/types/alarm.types';
import {
  addFavorite,
  clearHistory,
  EMPTY_HISTORY,
  favoriteItems,
  frequentItems,
  isFavorite,
  recordAlarmSet,
  removeHistoryItem,
  unrecordAlarmSet,
} from './history';
import { deepFreeze } from './test-utils';

const SEVEN = { hours: 7, minutes: 0 };
const HALF_SIX = { hours: 6, minutes: 30 };

function history(used: Record<string, number>, favorites: string[] = []): AlarmHistory {
  return deepFreeze({ used, favorites });
}

describe('recordAlarmSet', () => {
  it('counts a new time once', () => {
    expect(recordAlarmSet(EMPTY_HISTORY, SEVEN)).toEqual({ used: { '07:00': 1 }, favorites: [] });
  });

  it('adds one to a time that was used before', () => {
    const before = history({ '07:00': 2, '06:30': 1 });

    expect(recordAlarmSet(before, SEVEN).used).toEqual({ '07:00': 3, '06:30': 1 });
  });

  it('leaves the favourites and the input alone', () => {
    const before = history({}, ['06:30']);
    const after = recordAlarmSet(before, SEVEN);

    expect(after.favorites).toEqual(['06:30']);
    expect(before.used).toEqual({});
  });

  it('never changes EMPTY_HISTORY', () => {
    recordAlarmSet(EMPTY_HISTORY, SEVEN);

    expect(EMPTY_HISTORY).toEqual({ used: {}, favorites: [] });
  });
});

describe('unrecordAlarmSet', () => {
  it('takes one off the count', () => {
    expect(unrecordAlarmSet(history({ '07:00': 3 }), SEVEN).used).toEqual({ '07:00': 2 });
  });

  it('removes the time when the count reaches zero', () => {
    expect(unrecordAlarmSet(history({ '07:00': 1, '06:30': 2 }), SEVEN).used).toEqual({
      '06:30': 2,
    });
  });

  it('does nothing for a time that is not in the history', () => {
    const before = history({ '06:30': 2 });

    expect(unrecordAlarmSet(before, SEVEN)).toBe(before);
  });

  it('undoes recordAlarmSet', () => {
    const before = history({ '06:30': 2 }, ['07:00']);

    expect(unrecordAlarmSet(recordAlarmSet(before, SEVEN), SEVEN)).toEqual(before);
  });
});

describe('favourites', () => {
  it('adds a favourite', () => {
    const after = addFavorite(EMPTY_HISTORY, SEVEN);

    expect(after.favorites).toEqual(['07:00']);
    expect(isFavorite(after, SEVEN)).toBe(true);
    expect(isFavorite(after, HALF_SIX)).toBe(false);
  });

  it('never adds the same time twice', () => {
    const before = history({}, ['07:00']);

    expect(addFavorite(before, SEVEN)).toBe(before);
  });

  it('keeps the usage counts', () => {
    expect(addFavorite(history({ '07:00': 4 }), HALF_SIX).used).toEqual({ '07:00': 4 });
  });
});

describe('removeHistoryItem', () => {
  it('removes a time from the usage list only', () => {
    const before = history({ '07:00': 4, '06:30': 1 }, ['07:00']);
    const after = removeHistoryItem(before, 'used', '07:00');

    expect(after.used).toEqual({ '06:30': 1 });
    expect(after.favorites).toEqual(['07:00']);
  });

  it('removes a time from the favourites only', () => {
    const before = history({ '07:00': 4 }, ['06:30', '07:00']);
    const after = removeHistoryItem(before, 'favorites', '07:00');

    expect(after.favorites).toEqual(['06:30']);
    expect(after.used).toEqual({ '07:00': 4 });
  });

  it('does nothing when the time is not in that list', () => {
    const before = history({ '07:00': 4 }, ['06:30']);

    expect(removeHistoryItem(before, 'used', '06:30')).toBe(before);
    expect(removeHistoryItem(before, 'favorites', '07:00')).toBe(before);
  });

  it('is not fooled by keys inherited from Object', () => {
    const before = history({ '07:00': 4 });

    expect(removeHistoryItem(before, 'used', 'toString')).toBe(before);
  });
});

describe('frequentItems', () => {
  it('is empty with no history', () => {
    expect(frequentItems(EMPTY_HISTORY)).toEqual([]);
  });

  it('lists times by time of day with their counts', () => {
    const items = frequentItems(history({ '07:00': 1, '06:30': 5, '22:15': 2 }));

    expect(items).toEqual([
      { key: '06:30', time: HALF_SIX, used: 5 },
      { key: '07:00', time: SEVEN, used: 1 },
      { key: '22:15', time: { hours: 22, minutes: 15 }, used: 2 },
    ]);
  });

  it('keeps only the most used, then sorts those by time of day', () => {
    const used = {
      '05:00': 1,
      '06:00': 9,
      '07:00': 3,
      '08:00': 7,
      '09:00': 2,
      '10:00': 8,
      '11:00': 4,
      '12:00': 6,
    };

    const keys = frequentItems(history(used)).map((item) => item.key);

    expect(NUM_HISTORY_ITEMS).toBe(6);
    expect(keys).toEqual(['06:00', '07:00', '08:00', '10:00', '11:00', '12:00']);
  });

  it('breaks ties in the count by time of day', () => {
    const used = { '09:00': 1, '08:00': 1, '07:00': 1, '23:00': 2 };

    const keys = frequentItems(history(used), 3).map((item) => item.key);

    expect(keys).toEqual(['07:00', '08:00', '23:00']);
  });

  it('shows everything when the limit is not positive', () => {
    const used = { '09:00': 1, '08:00': 1, '07:00': 1 };

    expect(frequentItems(history(used), 0)).toHaveLength(3);
  });

  it('skips broken entries', () => {
    const used = { '07:00': 2, nonsense: 5, '25:00': 3, '06:30': 0 };

    expect(frequentItems(history(used)).map((item) => item.key)).toEqual(['07:00']);
  });
});

describe('favoriteItems', () => {
  it('sorts favourites by time of day and takes the counts from the history', () => {
    const items = favoriteItems(history({ '07:00': 3 }, ['22:15', '07:00', '06:30']));

    expect(items).toEqual([
      { key: '06:30', time: HALF_SIX, used: 1 },
      { key: '07:00', time: SEVEN, used: 3 },
      { key: '22:15', time: { hours: 22, minutes: 15 }, used: 1 },
    ]);
  });

  it('counts a favourite once when the stored count is broken', () => {
    const items = favoriteItems(history({ '07:00': 0 }, ['07:00']));

    expect(items).toEqual([{ key: '07:00', time: SEVEN, used: 1 }]);
  });

  it('shows each favourite once and skips broken ones', () => {
    const items = favoriteItems(history({}, ['07:00', 'nope', '07:00']));

    expect(items.map((item) => item.key)).toEqual(['07:00']);
  });
});

describe('clearHistory', () => {
  it('drops the usage counts and keeps the favourites', () => {
    const before = history({ '07:00': 3, '06:30': 1 }, ['06:30']);

    expect(clearHistory(before)).toEqual({ used: {}, favorites: ['06:30'] });
  });
});
