/**
 * @fileoverview Tests for the module list, the settings sanitiser and the persisted data
 * sanitiser. Stored data can be anything (old versions, hand edits, corrupt JSON), so every
 * field is checked and nothing may throw.
 */
import { DEFAULT_SETTINGS, SETTING_RANGES } from '@/constants/defaults';
import { APP_DATA_VERSION } from '@/types/app.types';
import { defaultAlarms, FIRST_ALARM_ID } from './alarms';
import { EMPTY_HISTORY } from './history';
import {
  defaultAppData,
  MODULES,
  sanitizeAppData,
  sanitizeSettings,
  sanitizeSound,
} from './settings';

const GARBAGE: unknown[] = [undefined, null, 0, 42, 'settings', true, [], [1, 2], () => 1];

describe('MODULES', () => {
  it('lists the three alarm types in the order of the original', () => {
    expect(MODULES.map((m) => m.id)).toEqual(['normal', 'blubbels', 'movement']);
    expect(MODULES.map((m) => m.name)).toEqual(['Normal', 'Bubble game', 'Movement']);
  });

  it('describes each one in a single plain sentence', () => {
    for (const module of MODULES) {
      expect(module.description).toMatch(/^[A-Z][^.]*\.$/);
    }
  });
});

describe('sanitizeSettings', () => {
  it('returns the defaults for anything that is not an object', () => {
    for (const input of GARBAGE) {
      expect(sanitizeSettings(input)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('keeps valid settings as they are', () => {
    const valid = {
      defaultModule: 'movement',
      snoozeTimeMin: 15,
      numSnoozeMax: 0,
      maxVolumePct: 35,
      useVibration: true,
      alarmTimeoutMin: 600,
      inactivityTimeoutSec: 0,
      blubbelsThreshold: 9999,
      movementThreshold: 1,
      turnOffViaCharger: true,
      sound: 'system',
      games: ['plop'],
    };

    expect(sanitizeSettings(valid)).toEqual(valid);
  });

  it('reads the alarm type of data version 1 (module) as the default type', () => {
    expect(sanitizeSettings({ module: 'normal' }).defaultModule).toBe('normal');
    expect(sanitizeSettings({ module: 'normal', defaultModule: 'movement' }).defaultModule).toBe(
      'movement',
    );
    expect(sanitizeSettings({ module: 'normal', defaultModule: 'x' }).defaultModule).toBe('normal');
  });

  it('fills in missing fields', () => {
    expect(sanitizeSettings({ snoozeTimeMin: 5 })).toEqual({
      ...DEFAULT_SETTINGS,
      snoozeTimeMin: 5,
    });
  });

  it('clamps every number into its range', () => {
    const keys = Object.keys(SETTING_RANGES) as (keyof typeof SETTING_RANGES)[];
    for (const key of keys) {
      const range = SETTING_RANGES[key];

      expect(sanitizeSettings({ [key]: range.min - 1000 })[key]).toBe(range.min);
      expect(sanitizeSettings({ [key]: range.max + 1000 })[key]).toBe(range.max);
    }
  });

  it('rounds numbers to whole values', () => {
    expect(sanitizeSettings({ snoozeTimeMin: 7.6, maxVolumePct: 33.2 })).toMatchObject({
      snoozeTimeMin: 8,
      maxVolumePct: 33,
    });
  });

  it('replaces values of the wrong type with the defaults', () => {
    const broken = {
      module: 'telepathy',
      snoozeTimeMin: '10',
      numSnoozeMax: Number.NaN,
      maxVolumePct: Number.POSITIVE_INFINITY,
      useVibration: 'yes',
      alarmTimeoutMin: null,
      inactivityTimeoutSec: {},
      blubbelsThreshold: [500],
      movementThreshold: true,
      turnOffViaCharger: 1,
      sound: 42,
    };

    expect(sanitizeSettings(broken)).toEqual(DEFAULT_SETTINGS);
  });

  it('reads the old ids of the bundled sound as classic', () => {
    expect(sanitizeSettings({ sound: 'evil' }).sound).toBe('classic');
    expect(sanitizeSettings({ sound: 'scallywag' }).sound).toBe('classic');
    expect(sanitizeSettings({ sound: 'classic' }).sound).toBe('classic');
    expect(sanitizeSettings({ sound: 'system' }).sound).toBe('system');
  });

  it.each([
    ['classic', 'classic'],
    ['system', 'system'],
    ['evil', 'classic'],
    ['scallywag', 'classic'],
    ['kazoo', 'classic'],
    [undefined, 'classic'],
  ])('sanitizeSound reads %p as %p', (stored, sound) => {
    expect(sanitizeSound(stored)).toBe(sound);
  });

  it('starts with both games and keeps a valid choice in the usual order', () => {
    expect(sanitizeSettings({}).games).toEqual(['blubbels', 'plop']);
    expect(sanitizeSettings({ games: ['plop'] }).games).toEqual(['plop']);
    expect(sanitizeSettings({ games: ['plop', 'blubbels', 'plop'] }).games).toEqual([
      'blubbels',
      'plop',
    ]);
  });

  it.each([[[]], [['tetris']], ['plop'], [null]])(
    'falls back to both games for %p, since one must always be on',
    (games) => {
      expect(sanitizeSettings({ games }).games).toEqual(['blubbels', 'plop']);
    },
  );

  it('drops fields it does not know', () => {
    expect(sanitizeSettings({ fullscreen: true, preventDeviceLock: true })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('returns a fresh object every time', () => {
    const settings = sanitizeSettings(null);

    expect(settings).not.toBe(DEFAULT_SETTINGS);
    expect(sanitizeSettings(settings)).not.toBe(settings);
  });
});

describe('defaultAppData', () => {
  it('starts with the defaults, a 07:00 alarm switched off and no history', () => {
    expect(defaultAppData()).toEqual({
      version: APP_DATA_VERSION,
      settings: DEFAULT_SETTINGS,
      alarms: defaultAlarms('blubbels'),
      history: EMPTY_HISTORY,
      blubbelsHighScore: 0,
      plopHighScore: 0,
    });
  });

  it('hands out fresh objects that share nothing with the constants', () => {
    const a = defaultAppData();
    const b = defaultAppData();

    expect(a).not.toBe(b);
    expect(a.settings).not.toBe(DEFAULT_SETTINGS);
    expect(a.history).not.toBe(EMPTY_HISTORY);
    expect(a.history.used).not.toBe(b.history.used);
    expect(a.alarms).not.toBe(b.alarms);
    expect(a.alarms[0].time).not.toBe(b.alarms[0].time);
  });
});

describe('sanitizeAppData', () => {
  const stored = {
    version: APP_DATA_VERSION,
    settings: { ...DEFAULT_SETTINGS, defaultModule: 'normal', snoozeTimeMin: 5 },
    alarms: [
      {
        id: 'a1',
        time: { hours: 6, minutes: 45 },
        enabled: true,
        repeatDays: [],
        module: 'movement',
        label: '',
        triggerAt: 1_800_000_000_000,
      },
      {
        id: 'b2',
        time: { hours: 9, minutes: 0 },
        enabled: true,
        repeatDays: [0, 6],
        module: 'blubbels',
        label: 'Weekend',
        triggerAt: null,
      },
    ],
    history: { used: { '06:45': 3, '07:00': 1 }, favorites: ['06:45'] },
    blubbelsHighScore: 1234,
    plopHighScore: 567,
  };

  it('returns the defaults for anything that is not an object', () => {
    for (const input of GARBAGE) {
      expect(sanitizeAppData(input)).toEqual(defaultAppData());
    }
  });

  it('keeps valid data as it is', () => {
    expect(sanitizeAppData(stored)).toEqual(stored);
  });

  it('survives a JSON round trip', () => {
    expect(sanitizeAppData(JSON.parse(JSON.stringify(stored)))).toEqual(stored);
  });

  it('sanitises the settings', () => {
    const data = sanitizeAppData({ ...stored, settings: { snoozeTimeMin: 999 } });

    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, snoozeTimeMin: 60 });
  });

  it('accepts any version and writes the current one', () => {
    expect(sanitizeAppData({ ...stored, version: 0 }).version).toBe(APP_DATA_VERSION);
    expect(sanitizeAppData({ ...stored, version: 'two' }).version).toBe(APP_DATA_VERSION);
  });

  describe('alarms', () => {
    it('drops bad entries and repeated ids, filling in types from the default', () => {
      const alarms = [
        stored.alarms[0],
        'junk',
        { ...stored.alarms[1], id: 'a1' },
        { id: 'c3', time: { hours: 5, minutes: 0 } },
      ];

      expect(sanitizeAppData({ ...stored, alarms }).alarms).toEqual([
        stored.alarms[0],
        { ...defaultAlarms('normal')[0], id: 'c3', time: { hours: 5, minutes: 0 } },
      ]);
    });

    it('keeps an empty list empty', () => {
      expect(sanitizeAppData({ ...stored, alarms: [] }).alarms).toEqual([]);
    });

    it('starts a new install with one 07:00 alarm switched off', () => {
      expect(sanitizeAppData({ settings: { module: 'movement' } }).alarms).toEqual(
        defaultAlarms('movement'),
      );
    });
  });

  describe('data version 1', () => {
    const v1 = {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, defaultModule: undefined, module: 'movement' },
      alarm: { time: { hours: 6, minutes: 45 }, enabled: true, triggerAt: 1_800_000_000_000 },
      history: stored.history,
      blubbelsHighScore: 1234,
      plopHighScore: 567,
    };

    function alarmOf(alarm: unknown) {
      return sanitizeAppData({ ...v1, alarm }).alarms[0];
    }

    it('moves the one alarm into the list as a one-shot alarm of the old type', () => {
      expect(sanitizeAppData(v1)).toEqual({
        version: APP_DATA_VERSION,
        settings: { ...DEFAULT_SETTINGS, defaultModule: 'movement' },
        alarms: [
          {
            id: FIRST_ALARM_ID,
            time: { hours: 6, minutes: 45 },
            enabled: true,
            repeatDays: [],
            module: 'movement',
            label: '',
            triggerAt: 1_800_000_000_000,
          },
        ],
        history: stored.history,
        blubbelsHighScore: 1234,
        plopHighScore: 567,
      });
    });

    it('falls back to 07:00 switched off', () => {
      for (const alarm of GARBAGE.filter((value) => value !== undefined)) {
        expect(alarmOf(alarm)).toEqual(defaultAlarms('movement')[0]);
      }
    });

    it('clamps and rounds the time', () => {
      expect(alarmOf({ time: { hours: 25, minutes: -3 }, enabled: false }).time).toEqual({
        hours: 23,
        minutes: 0,
      });
      expect(alarmOf({ time: { hours: 6.4, minutes: 59.9 }, enabled: false }).time).toEqual({
        hours: 6,
        minutes: 59,
      });
    });

    it('fills in a missing or broken part of the time', () => {
      expect(alarmOf({ time: { hours: 6 } }).time).toEqual({ hours: 6, minutes: 0 });
      expect(alarmOf({ time: { hours: 'six', minutes: 15 } }).time).toEqual({
        hours: 7,
        minutes: 15,
      });
    });

    it('only keeps a trigger time while the alarm is on', () => {
      expect(alarmOf({ ...v1.alarm, enabled: false }).triggerAt).toBeNull();
      expect(alarmOf({ ...v1.alarm, enabled: 'true' })).toMatchObject({
        enabled: false,
        triggerAt: null,
      });
    });

    it('drops a broken trigger time but keeps the alarm on', () => {
      for (const triggerAt of [undefined, 'soon', Number.NaN, -5, {}]) {
        expect(alarmOf({ ...v1.alarm, triggerAt })).toMatchObject({
          enabled: true,
          triggerAt: null,
        });
      }
    });

    it('rounds the trigger time to whole milliseconds', () => {
      expect(alarmOf({ ...v1.alarm, triggerAt: 1000.4 }).triggerAt).toBe(1000);
    });
  });

  describe('history', () => {
    function historyOf(history: unknown) {
      return sanitizeAppData({ ...stored, history }).history;
    }

    it('falls back to an empty history', () => {
      for (const history of GARBAGE) {
        expect(historyOf(history)).toEqual(EMPTY_HISTORY);
      }
    });

    it('keeps only well formed times with positive counts', () => {
      const used = {
        '07:00': 2,
        '06:30': 1.6,
        '7:15': 4,
        '24:00': 1,
        '08:00': 0,
        '09:00': -2,
        '10:00': 'many',
        '11:00': Number.NaN,
        toString: 3,
      };

      expect(historyOf({ used, favorites: [] }).used).toEqual({ '07:00': 2, '06:30': 2 });
    });

    it('keeps only well formed favourites, once each', () => {
      const favorites = ['07:00', '07:00', 'late', 7, null, '06:30', '23:60'];

      expect(historyOf({ used: {}, favorites }).favorites).toEqual(['07:00', '06:30']);
    });

    it('copes with lists of the wrong type', () => {
      expect(historyOf({ used: ['07:00'], favorites: { '07:00': 1 } })).toEqual(EMPTY_HISTORY);
    });
  });

  describe('blubbelsHighScore', () => {
    function scoreOf(blubbelsHighScore: unknown) {
      return sanitizeAppData({ ...stored, blubbelsHighScore }).blubbelsHighScore;
    }

    it('keeps a whole, non-negative score', () => {
      expect(scoreOf(880)).toBe(880);
      expect(scoreOf(880.7)).toBe(881);
    });

    it('falls back to zero', () => {
      for (const score of [-10, 'lots', Number.NaN, null, undefined]) {
        expect(scoreOf(score)).toBe(0);
      }
    });
  });

  it('never throws, even on objects that throw when read', () => {
    const hostile = new Proxy(
      {},
      {
        get() {
          throw new Error('boom');
        },
      },
    );

    expect(sanitizeAppData(hostile)).toEqual(defaultAppData());
    expect(sanitizeSettings(hostile)).toEqual(DEFAULT_SETTINGS);
  });
});
