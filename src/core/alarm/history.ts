/**
 * @fileoverview Alarm history and favourites (legacy/maemo/src/alarmhistory.cpp,
 * mainwindow.cpp setEvilAlarm/unsetEvilAlarm). Immutable updates: a call that changes
 * nothing returns the history it was given.
 *
 * Ported from EvilAlarm's src/alarmhistory.cpp and src/mainwindow.cpp by Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { NUM_HISTORY_ITEMS } from '@/constants/defaults';
import type { AlarmHistory, AlarmTime, HistoryItem } from '@/types/alarm.types';
import { parseTimeKey, timeKey } from './time';

export const EMPTY_HISTORY: AlarmHistory = { used: {}, favorites: [] };

function withoutKey(used: Record<string, number>, key: string): Record<string, number> {
  return Object.fromEntries(Object.entries(used).filter(([k]) => k !== key));
}

function minutesOfDay(item: HistoryItem): number {
  return item.time.hours * 60 + item.time.minutes;
}

function byTimeOfDay(a: HistoryItem, b: HistoryItem): number {
  return minutesOfDay(a) - minutesOfDay(b);
}

/** A list item for a stored key, or null when the key or the count is broken. */
function toItem(key: string, used: number): HistoryItem | null {
  const time = parseTimeKey(key);
  if (time === null || !(used > 0)) {
    return null;
  }
  return { key: timeKey(time), time, used };
}

function isItem(item: HistoryItem | null): item is HistoryItem {
  return item !== null;
}

/** setAlarmScallywag: used[time] += 1 */
export function recordAlarmSet(history: AlarmHistory, time: AlarmTime): AlarmHistory {
  const key = timeKey(time);
  const count = Object.hasOwn(history.used, key) ? history.used[key] : 0;
  return { ...history, used: { ...history.used, [key]: count + 1 } };
}

/** unsetAlarmScallywag: used[time] -= 1, removing the key at 0. No-op if absent. */
export function unrecordAlarmSet(history: AlarmHistory, time: AlarmTime): AlarmHistory {
  const key = timeKey(time);
  if (!Object.hasOwn(history.used, key)) {
    return history;
  }
  const count = history.used[key];
  if (count <= 1) {
    return { ...history, used: withoutKey(history.used, key) };
  }
  return { ...history, used: { ...history.used, [key]: count - 1 } };
}

export function addFavorite(history: AlarmHistory, time: AlarmTime): AlarmHistory {
  const key = timeKey(time);
  if (history.favorites.includes(key)) {
    return history;
  }
  return { ...history, favorites: [...history.favorites, key] };
}

export function isFavorite(history: AlarmHistory, time: AlarmTime): boolean {
  return history.favorites.includes(timeKey(time));
}

/** Long press on an item: remove it from that list only. */
export function removeHistoryItem(
  history: AlarmHistory,
  list: 'used' | 'favorites',
  key: string,
): AlarmHistory {
  if (list === 'used') {
    return Object.hasOwn(history.used, key)
      ? { ...history, used: withoutKey(history.used, key) }
      : history;
  }
  return history.favorites.includes(key)
    ? { ...history, favorites: history.favorites.filter((k) => k !== key) }
    : history;
}

/**
 * "Frequently used": the `max` most used times (ties go to the earlier time of day), then
 * sorted by time of day. A `max` of 0 or less shows them all, as loadAlarmList did.
 */
export function frequentItems(
  history: AlarmHistory,
  max: number = NUM_HISTORY_ITEMS,
): HistoryItem[] {
  const items = Object.entries(history.used)
    .map(([key, used]) => toItem(key, used))
    .filter(isItem);
  const ranked = items.sort((a, b) => b.used - a.used || byTimeOfDay(a, b));
  const chosen = max > 0 ? ranked.slice(0, max) : ranked;
  return chosen.sort(byTimeOfDay);
}

/** "Favorites", sorted by time of day; used comes from history (default 1). */
export function favoriteItems(history: AlarmHistory): HistoryItem[] {
  const keys = [...new Set(history.favorites)];
  return keys
    .map((key) => {
      const used = Object.hasOwn(history.used, key) ? history.used[key] : 1;
      return toItem(key, used > 0 ? used : 1);
    })
    .filter(isItem)
    .sort(byTimeOfDay);
}

/** Settings > "Clear alarm history": drops usage counts, keeps favourites. */
export function clearHistory(history: AlarmHistory): AlarmHistory {
  return { used: {}, favorites: history.favorites };
}
