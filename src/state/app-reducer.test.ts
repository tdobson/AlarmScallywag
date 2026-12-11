/**
 * @fileoverview The app data reducer: settings, favourites, the best scores, and the platform
 * effects each change asks for. The alarm actions are tested in alarm-reducer.test.ts.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { FIRST_ALARM_ID } from '@/core/alarm/alarms';
import { deepFreeze } from '@/core/alarm/test-utils';
import type { AppData } from '@/types/app.types';
import { type AppAction, isNewBestScore, reduceApp, validTime } from './app-reducer';
import { appDataWith } from './test-utils';

/** 10 March 2026, 06:00 London time (no daylight saving change nearby). */
const NOW = new Date(2026, 2, 10, 6, 0).getTime();
const SEVEN = { hours: 7, minutes: 0 };
const EIGHT_THIRTY = { hours: 8, minutes: 30 };
const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
const FIVE_MINUTES_MS = 5 * 60 * 1000;
const RING_DEFAULTS = {
  volume: 0.8,
  vibrate: false,
  sound: 'classic',
  timeoutMs: FIVE_MINUTES_MS,
} as const;

function reduce(data: AppData, ...actions: AppAction[]) {
  let state = deepFreeze(data);
  let effects: ReturnType<typeof reduceApp>['effects'] = [];
  for (const action of actions) {
    const result = reduceApp(state, action);
    state = deepFreeze(result.data);
    effects = [...effects, ...result.effects];
  }
  return { data: state, effects };
}

const alarmOff = () => appDataWith({ time: SEVEN, enabled: false, triggerAt: null });

describe('updateSettings', () => {
  it('sanitises the merged settings and re-configures the platform', () => {
    const { data, effects } = reduce(alarmOff(), {
      type: 'updateSettings',
      patch: { maxVolumePct: 250, useVibration: true },
    });

    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, maxVolumePct: 100, useVibration: true });
    expect(effects).toEqual([
      {
        type: 'configure',
        options: { volume: 1, vibrate: true, sound: 'classic', timeoutMs: FIVE_MINUTES_MS },
      },
    ]);
  });

  it('does nothing when no setting changes', () => {
    const off = alarmOff();
    const result = reduceApp(off, {
      type: 'updateSettings',
      patch: { defaultModule: 'blubbels' },
    });

    expect(result.data).toBe(off);
    expect(result.effects).toEqual([]);
  });
});

describe('history lists', () => {
  it('adds a favourite once', () => {
    const { data } = reduce(
      alarmOff(),
      { type: 'addFavorite', time: EIGHT_THIRTY },
      { type: 'addFavorite', time: EIGHT_THIRTY },
    );

    expect(data.history.favorites).toEqual(['08:30']);
  });

  it('removes an item from one list only', () => {
    const start = appDataWith({}, { history: { used: { '08:30': 2 }, favorites: ['08:30'] } });
    const { data } = reduce(start, { type: 'removeHistoryItem', list: 'used', key: '08:30' });

    expect(data.history).toEqual({ used: {}, favorites: ['08:30'] });
  });

  it('clearing drops the counts and keeps favourites', () => {
    const start = appDataWith({}, { history: { used: { '08:30': 2 }, favorites: ['09:00'] } });
    const { data } = reduce(start, { type: 'clearHistory' });

    expect(data.history).toEqual({ used: {}, favorites: ['09:00'] });
  });

  it('no-op history changes return the same data', () => {
    const off = alarmOff();

    expect(reduceApp(off, { type: 'clearHistory' }).data).toBe(off);
    expect(reduceApp(off, { type: 'removeHistoryItem', list: 'favorites', key: 'x' }).data).toBe(
      off,
    );
  });
});

describe('recordBlubbelsScore', () => {
  it('keeps the best score', () => {
    const start = appDataWith({}, { blubbelsHighScore: 300 });

    expect(reduce(start, { type: 'recordBlubbelsScore', score: 420 }).data.blubbelsHighScore).toBe(
      420,
    );
    expect(reduceApp(start, { type: 'recordBlubbelsScore', score: 300 }).data).toBe(start);
    expect(reduceApp(start, { type: 'recordBlubbelsScore', score: 12 }).data).toBe(start);
  });

  it('only a higher, finite score is a new best', () => {
    expect(isNewBestScore(300, 301)).toBe(true);
    expect(isNewBestScore(300, 300)).toBe(false);
    expect(isNewBestScore(0, Number.NaN)).toBe(false);
    expect(isNewBestScore(0, -5)).toBe(false);
  });
});

describe('recordPlopScore', () => {
  it('keeps the best Plop score, apart from the Blubbels one', () => {
    const start = appDataWith({}, { blubbelsHighScore: 900, plopHighScore: 300 });

    const next = reduce(start, { type: 'recordPlopScore', score: 420 }).data;
    expect(next.plopHighScore).toBe(420);
    expect(next.blubbelsHighScore).toBe(900);
    expect(reduceApp(start, { type: 'recordPlopScore', score: 299 }).data).toBe(start);
  });
});

describe('syncRingOptions', () => {
  it('only configures', () => {
    const off = alarmOff();

    expect(reduceApp(off, { type: 'syncRingOptions' })).toEqual({
      data: off,
      effects: [{ type: 'configure', options: RING_DEFAULTS }],
    });
  });
});

describe('alarm actions', () => {
  it('go to the alarm reducer', () => {
    const { data } = reduce(alarmOff(), {
      type: 'setAlarmEnabled',
      id: FIRST_ALARM_ID,
      enabled: true,
      now: NOW,
    });

    expect(data.alarms[0]).toMatchObject({ enabled: true, triggerAt: AT_SEVEN });
  });
});

describe('validTime', () => {
  it('accepts whole hours and minutes in range', () => {
    expect(validTime({ hours: 0, minutes: 0 })).toEqual({ hours: 0, minutes: 0 });
    expect(validTime({ hours: 23, minutes: 59 })).toEqual({ hours: 23, minutes: 59 });
    expect(validTime({ hours: 23, minutes: 60 })).toBeNull();
  });
});
