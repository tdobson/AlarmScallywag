/**
 * @fileoverview The app data reducer: alarm switching and history counts as in mainwindow.cpp,
 * settings, favourites, the best score, and the platform effects each change asks for.
 */
import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { deepFreeze } from '@/core/alarm/test-utils';
import type { AppData } from '@/types/app.types';
import { type AppAction, isNewBestScore, reduceApp, validTime } from './app-reducer';
import { appDataWith } from './test-utils';

/** 10 March 2026, 06:00 London time (no daylight saving change nearby). */
const NOW = new Date(2026, 2, 10, 6, 0).getTime();
const SEVEN = { hours: 7, minutes: 0 };
const EIGHT_THIRTY = { hours: 8, minutes: 30 };
const AT_SEVEN = new Date(2026, 2, 10, 7, 0).getTime();
const AT_EIGHT_THIRTY = new Date(2026, 2, 10, 8, 30).getTime();
const FIVE_MINUTES_MS = 5 * 60 * 1000;
const RING_DEFAULTS = {
  volume: 0.8,
  vibrate: false,
  sound: 'scallywag',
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
const alarmOn = (used = 1) =>
  appDataWith(
    { time: SEVEN, enabled: true, triggerAt: AT_SEVEN },
    { history: { used: { '07:00': used }, favorites: [] } },
  );

describe('setAlarmEnabled', () => {
  it('switching on computes the trigger, counts the time, configures then schedules', () => {
    const { data, effects } = reduce(alarmOff(), {
      type: 'setAlarmEnabled',
      enabled: true,
      now: NOW,
    });

    expect(data.alarm).toEqual({ time: SEVEN, enabled: true, triggerAt: AT_SEVEN });
    expect(data.history.used).toEqual({ '07:00': 1 });
    expect(effects).toEqual([
      { type: 'configure', options: RING_DEFAULTS },
      { type: 'schedule', triggerAt: AT_SEVEN },
    ]);
  });

  it('switching on after the time has passed today schedules tomorrow', () => {
    const late = new Date(2026, 2, 10, 7, 0, 30).getTime();
    const { data } = reduce(alarmOff(), { type: 'setAlarmEnabled', enabled: true, now: late });

    expect(data.alarm.triggerAt).toBe(new Date(2026, 2, 11, 7, 0).getTime());
  });

  it('configures with the current settings', () => {
    const start = appDataWith(
      { time: SEVEN },
      {
        settings: {
          ...DEFAULT_SETTINGS,
          maxVolumePct: 35,
          useVibration: true,
          sound: 'system',
          alarmTimeoutMin: 20,
        },
      },
    );
    const { effects } = reduce(start, { type: 'setAlarmEnabled', enabled: true, now: NOW });

    expect(effects[0]).toEqual({
      type: 'configure',
      options: { volume: 0.35, vibrate: true, sound: 'system', timeoutMs: 20 * 60 * 1000 },
    });
  });

  it('switching off cancels and uncounts the time', () => {
    const { data, effects } = reduce(alarmOn(3), {
      type: 'setAlarmEnabled',
      enabled: false,
      now: NOW,
    });

    expect(data.alarm).toEqual({ time: SEVEN, enabled: false, triggerAt: null });
    expect(data.history.used).toEqual({ '07:00': 2 });
    expect(effects).toEqual([{ type: 'cancel' }]);
  });

  it('switching off removes a count of one from history', () => {
    const { data } = reduce(alarmOn(1), { type: 'setAlarmEnabled', enabled: false, now: NOW });

    expect(data.history.used).toEqual({});
  });

  it('on then off leaves history as it was', () => {
    const start = alarmOff();
    const { data } = reduce(
      start,
      { type: 'setAlarmEnabled', enabled: true, now: NOW },
      { type: 'setAlarmEnabled', enabled: false, now: NOW },
    );

    expect(data.history).toEqual(start.history);
  });

  it('does nothing when the switch is already in that position', () => {
    const on = alarmOn();
    const off = alarmOff();

    expect(reduceApp(on, { type: 'setAlarmEnabled', enabled: true, now: NOW })).toEqual({
      data: on,
      effects: [],
    });
    expect(reduceApp(off, { type: 'setAlarmEnabled', enabled: false, now: NOW }).data).toBe(off);
  });
});

describe('setAlarmTime', () => {
  it('only stores the time while the alarm is off', () => {
    const { data, effects } = reduce(alarmOff(), {
      type: 'setAlarmTime',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(data.alarm).toEqual({ time: EIGHT_THIRTY, enabled: false, triggerAt: null });
    expect(data.history.used).toEqual({});
    expect(effects).toEqual([]);
  });

  it('while on moves the history count and reschedules', () => {
    const { data, effects } = reduce(alarmOn(2), {
      type: 'setAlarmTime',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(data.alarm).toEqual({ time: EIGHT_THIRTY, enabled: true, triggerAt: AT_EIGHT_THIRTY });
    expect(data.history.used).toEqual({ '07:00': 1, '08:30': 1 });
    expect(effects).toEqual([
      { type: 'configure', options: RING_DEFAULTS },
      { type: 'schedule', triggerAt: AT_EIGHT_THIRTY },
    ]);
  });

  it('the same time again changes nothing (setEvilAlarm returns early)', () => {
    const on = alarmOn();
    const result = reduceApp(on, { type: 'setAlarmTime', time: { ...SEVEN }, now: NOW });

    expect(result.data).toBe(on);
    expect(result.effects).toEqual([]);
  });

  it.each([
    { hours: 24, minutes: 0 },
    { hours: -1, minutes: 0 },
    { hours: 7, minutes: 60 },
    { hours: 7.5, minutes: 0 },
    { hours: Number.NaN, minutes: 0 },
  ])('ignores an impossible time %p', (time) => {
    const on = alarmOn();

    expect(reduceApp(on, { type: 'setAlarmTime', time, now: NOW }).data).toBe(on);
  });
});

describe('setAlarmFromHistory', () => {
  it('sets the time and switches the alarm on', () => {
    const { data, effects } = reduce(alarmOff(), {
      type: 'setAlarmFromHistory',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(data.alarm).toEqual({ time: EIGHT_THIRTY, enabled: true, triggerAt: AT_EIGHT_THIRTY });
    expect(data.history.used).toEqual({ '08:30': 1 });
    expect(effects.map((e) => e.type)).toEqual(['configure', 'schedule']);
  });

  it('replaces an alarm that is on, moving its count', () => {
    const { data } = reduce(alarmOn(1), {
      type: 'setAlarmFromHistory',
      time: EIGHT_THIRTY,
      now: NOW,
    });

    expect(data.history.used).toEqual({ '08:30': 1 });
    expect(data.alarm.triggerAt).toBe(AT_EIGHT_THIRTY);
  });

  it('the time already on keeps its count and is scheduled again', () => {
    const { data, effects } = reduce(alarmOn(4), {
      type: 'setAlarmFromHistory',
      time: SEVEN,
      now: NOW,
    });

    expect(data.history.used).toEqual({ '07:00': 4 });
    expect(effects).toContainEqual({ type: 'schedule', triggerAt: AT_SEVEN });
  });
});

describe('alarmFinished', () => {
  it('turns the one-shot alarm off, cancels, and keeps the history count', () => {
    const afterRing = AT_SEVEN + 3 * 60_000;
    const { data, effects } = reduce(alarmOn(2), { type: 'alarmFinished', now: afterRing });

    expect(data.alarm).toEqual({ time: SEVEN, enabled: false, triggerAt: null });
    expect(data.history.used).toEqual({ '07:00': 2 });
    expect(effects).toEqual([{ type: 'cancel' }]);
  });

  it('does nothing when the alarm is already off', () => {
    const off = alarmOff();

    expect(reduceApp(off, { type: 'alarmFinished', now: NOW })).toEqual({ data: off, effects: [] });
  });

  it('leaves an alarm that is still well in the future alone (not the one that rang)', () => {
    const on = alarmOn();

    expect(reduceApp(on, { type: 'alarmFinished', now: NOW }).data).toBe(on);
  });
});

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
        options: { volume: 1, vibrate: true, sound: 'scallywag', timeoutMs: FIVE_MINUTES_MS },
      },
    ]);
  });

  it('does nothing when no setting changes', () => {
    const off = alarmOff();
    const result = reduceApp(off, { type: 'updateSettings', patch: { module: 'blubbels' } });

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

describe('reconcile actions', () => {
  it('rescheduleAlarm moves the trigger and schedules it', () => {
    const moved = AT_SEVEN + 3_600_000;
    const { data, effects } = reduce(alarmOn(), { type: 'rescheduleAlarm', triggerAt: moved });

    expect(data.alarm.triggerAt).toBe(moved);
    expect(effects).toEqual([
      { type: 'configure', options: RING_DEFAULTS },
      { type: 'schedule', triggerAt: moved },
    ]);
  });

  it('rescheduleAlarm to the same trigger keeps the data and still schedules', () => {
    const on = alarmOn();
    const result = reduceApp(on, { type: 'rescheduleAlarm', triggerAt: AT_SEVEN });

    expect(result.data).toBe(on);
    expect(result.effects).toContainEqual({ type: 'schedule', triggerAt: AT_SEVEN });
  });

  it('rescheduleAlarm does nothing while the alarm is off', () => {
    const off = alarmOff();

    expect(reduceApp(off, { type: 'rescheduleAlarm', triggerAt: AT_SEVEN })).toEqual({
      data: off,
      effects: [],
    });
  });

  it('alarmExpired switches off without cancelling (a snooze may be pending)', () => {
    const { data, effects } = reduce(alarmOn(2), { type: 'alarmExpired' });

    expect(data.alarm).toEqual({ time: SEVEN, enabled: false, triggerAt: null });
    expect(data.history.used).toEqual({ '07:00': 2 });
    expect(effects).toEqual([]);
  });

  it('syncRingOptions only configures', () => {
    const off = alarmOff();

    expect(reduceApp(off, { type: 'syncRingOptions' })).toEqual({
      data: off,
      effects: [{ type: 'configure', options: RING_DEFAULTS }],
    });
  });
});

describe('validTime', () => {
  it('accepts whole hours and minutes in range', () => {
    expect(validTime({ hours: 0, minutes: 0 })).toEqual({ hours: 0, minutes: 0 });
    expect(validTime({ hours: 23, minutes: 59 })).toEqual({ hours: 23, minutes: 59 });
    expect(validTime({ hours: 23, minutes: 60 })).toBeNull();
  });
});
