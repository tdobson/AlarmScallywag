/**
 * @fileoverview Alarm history and favourites (legacy/maemo/src/alarmhistory.cpp,
 * mainwindow.cpp setEvilAlarm/unsetEvilAlarm). Immutable updates.
 * STUB: signatures are the contract.
 */
import type { AlarmHistory, AlarmTime, HistoryItem } from '@/types/alarm.types';

export const EMPTY_HISTORY: AlarmHistory = { used: {}, favorites: [] };

/** setEvilAlarm: used[time] += 1 */
export function recordAlarmSet(_history: AlarmHistory, _time: AlarmTime): AlarmHistory {
  throw new Error('not implemented');
}

/** unsetEvilAlarm: used[time] -= 1, removing the key at 0. No-op if absent. */
export function unrecordAlarmSet(_history: AlarmHistory, _time: AlarmTime): AlarmHistory {
  throw new Error('not implemented');
}

export function addFavorite(_history: AlarmHistory, _time: AlarmTime): AlarmHistory {
  throw new Error('not implemented');
}

export function isFavorite(_history: AlarmHistory, _time: AlarmTime): boolean {
  throw new Error('not implemented');
}

/** Long press on an item: remove it from that list only. */
export function removeHistoryItem(
  _history: AlarmHistory,
  _list: 'used' | 'favorites',
  _key: string,
): AlarmHistory {
  throw new Error('not implemented');
}

/** "Frequently used": the max most used times, then sorted by time of day. */
export function frequentItems(_history: AlarmHistory, _max?: number): HistoryItem[] {
  throw new Error('not implemented');
}

/** "Favorites", sorted by time of day; used comes from history (default 1). */
export function favoriteItems(_history: AlarmHistory): HistoryItem[] {
  throw new Error('not implemented');
}

/** Settings > "Clear alarm history": drops usage counts, keeps favourites. */
export function clearHistory(_history: AlarmHistory): AlarmHistory {
  throw new Error('not implemented');
}
