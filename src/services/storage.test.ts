/**
 * @fileoverview Persistence round trips and the sanitisers: whatever is stored, loading never
 * throws and never returns something the app cannot use.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { startSession } from '@/core/alarm/session';
import { defaultAppData } from '@/core/alarm/settings';
import { legacyStorageKeys } from '@/core/storage-keys';
import {
  clearSession,
  DATA_KEY,
  DATA_NAME,
  loadAppData,
  loadSession,
  readAppData,
  SESSION_KEY,
  SESSION_NAME,
  sanitizeSession,
  saveAppData,
  saveSession,
} from './storage';

const T0 = 1_700_000_000_000;

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('app data', () => {
  it('falls back to defaults when nothing is stored', async () => {
    expect(await loadAppData()).toEqual(defaultAppData());
  });

  it('round trips', async () => {
    const data = { ...defaultAppData(), blubbelsHighScore: 640 };
    await saveAppData(data);

    expect(await loadAppData()).toEqual(data);
  });

  it('falls back to defaults for a corrupt blob', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await AsyncStorage.setItem(DATA_KEY, '{not json');

    expect(await readAppData()).toEqual({ data: defaultAppData(), readFailed: false });
    warn.mockRestore();
  });

  it('says so when storage cannot be read, and gives the defaults', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(AsyncStorage, 'multiGet').mockRejectedValueOnce(new Error('locked'));

    expect(await readAppData()).toEqual({ data: defaultAppData(), readFailed: true });
    warn.mockRestore();
  });
});

describe('session', () => {
  it('round trips and clears', async () => {
    const session = startSession('movement', T0, { test: false });
    await saveSession(session);
    expect(await loadSession()).toEqual(session);

    await clearSession();
    expect(await loadSession()).toBeNull();
  });

  it('returns null for a corrupt blob', async () => {
    await AsyncStorage.setItem(SESSION_KEY, '[1, 2');

    expect(await loadSession()).toBeNull();
  });
});

describe('moving data saved by earlier builds', () => {
  const [NEWER_DATA_KEY, OLDER_DATA_KEY] = legacyStorageKeys(DATA_NAME);
  const [NEWER_SESSION_KEY, OLDER_SESSION_KEY] = legacyStorageKeys(SESSION_NAME);

  it('uses the current keys, and knows both older prefixes', () => {
    expect(DATA_KEY).toBe('wakeypop:data:v1');
    expect(SESSION_KEY).toBe('wakeypop:session:v1');
    expect(NEWER_DATA_KEY).toBe('alarmscallywag:data:v1');
    expect(OLDER_DATA_KEY).toBe('evilalarm:data:v1');
    expect(NEWER_SESSION_KEY).toBe('alarmscallywag:session:v1');
    expect(OLDER_SESSION_KEY).toBe('evilalarm:session:v1');
  });

  it.each([
    ['newer', NEWER_DATA_KEY],
    ['older', OLDER_DATA_KEY],
  ])(
    'loads app data under the %s prefix once, moves it and removes the old key',
    async (_, oldKey) => {
      const data = { ...defaultAppData(), blubbelsHighScore: 777 };
      await AsyncStorage.setItem(oldKey, JSON.stringify(data));

      expect(await loadAppData()).toEqual(data);
      expect(await AsyncStorage.getItem(oldKey)).toBeNull();
      expect(JSON.parse((await AsyncStorage.getItem(DATA_KEY)) ?? 'null')).toEqual(data);
      expect(await loadAppData()).toEqual(data);
    },
  );

  it('prefers the current key and leaves the old ones alone when they all exist', async () => {
    const current = { ...defaultAppData(), blubbelsHighScore: 900 };
    const old = { ...defaultAppData(), blubbelsHighScore: 100 };
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(current));
    await AsyncStorage.setItem(NEWER_DATA_KEY, JSON.stringify(old));
    await AsyncStorage.setItem(OLDER_DATA_KEY, JSON.stringify(old));

    expect(await loadAppData()).toEqual(current);
    expect(await AsyncStorage.getItem(NEWER_DATA_KEY)).not.toBeNull();
    expect(await AsyncStorage.getItem(OLDER_DATA_KEY)).not.toBeNull();
  });

  it('prefers the newer of two old prefixes and leaves the older one alone', async () => {
    const newer = { ...defaultAppData(), blubbelsHighScore: 300 };
    const older = { ...defaultAppData(), blubbelsHighScore: 200 };
    await AsyncStorage.setItem(NEWER_DATA_KEY, JSON.stringify(newer));
    await AsyncStorage.setItem(OLDER_DATA_KEY, JSON.stringify(older));

    expect(await loadAppData()).toEqual(newer);
    expect(await AsyncStorage.getItem(NEWER_DATA_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(OLDER_DATA_KEY)).not.toBeNull();
  });

  it('still loads the old data when the move fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const data = { ...defaultAppData(), blubbelsHighScore: 555 };
    await AsyncStorage.multiSet([[OLDER_DATA_KEY, JSON.stringify(data)]]);
    // The in-memory AsyncStorage is a jest.fn: fail its next setItem once, the move's.
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));

    expect(await loadAppData()).toEqual(data);
    expect(await AsyncStorage.getItem(OLDER_DATA_KEY)).not.toBeNull();
    expect(await AsyncStorage.getItem(DATA_KEY)).toBeNull();
    warn.mockRestore();
  });

  it.each([
    ['newer', NEWER_SESSION_KEY],
    ['older', OLDER_SESSION_KEY],
  ])('moves a ringing session under the %s prefix over too', async (_, oldKey) => {
    const session = startSession('blubbels', T0, { test: false });
    await AsyncStorage.setItem(oldKey, JSON.stringify(session));

    expect(await loadSession()).toEqual(session);
    expect(await AsyncStorage.getItem(oldKey)).toBeNull();
    expect(await AsyncStorage.getItem(SESSION_KEY)).not.toBeNull();
  });

  it.each(['evil', 'scallywag'])(
    'reads the old sound id %p as the bundled sound',
    async (sound) => {
      await AsyncStorage.setItem(
        OLDER_DATA_KEY,
        JSON.stringify({ ...defaultAppData(), settings: { ...defaultAppData().settings, sound } }),
      );

      expect((await loadAppData()).settings.sound).toBe('classic');
    },
  );
});

describe('sanitizeSession', () => {
  const valid = startSession('blubbels', T0, { test: false });

  it('keeps a valid session as it is', () => {
    const full = {
      ...valid,
      phase: 'snoozing',
      snoozeUntil: T0 + 600_000,
      playing: false,
      playingSince: null,
      lastMotion: { x: 1, y: 2, z: 3 },
      gameOver: { score: 120, needed: 500, passed: false },
    } as const;

    expect(sanitizeSession(full)).toEqual(full);
  });

  it.each([
    null,
    'session',
    [],
    { ...valid, phase: 'exploded' },
    { ...valid, module: 'tetris' },
    { ...valid, startedAt: 'yesterday' },
    { ...valid, volume: Number.NaN },
    { ...valid, playing: 'yes' },
    { ...valid, test: undefined },
    { ...valid, phase: 'snoozing', snoozeUntil: null },
  ])('rejects %p', (value) => {
    expect(sanitizeSession(value)).toBeNull();
  });

  it('fills missing optional fields and clamps numbers', () => {
    const { snoozeUntil, playingSince, lastMotion, gameOver, dismissReason, ...core } = valid;
    const older = { ...core, volume: 3, numSnooze: -2, dismissReason: 'bored', gameOver: 'x' };

    expect(sanitizeSession(older)).toEqual({
      ...valid,
      volume: 1,
      numSnooze: 0,
      playingSince: T0,
    });
  });

  it('keeps the game a ring plays, and reads a session saved before Plop as Blubbels', () => {
    const plop = startSession('blubbels', T0, { test: false, game: 'plop' });
    const { game, ...older } = valid;

    expect(sanitizeSession(plop)?.game).toBe('plop');
    expect(sanitizeSession(older)?.game).toBe('blubbels');
    expect(sanitizeSession({ ...valid, game: 'tetris' })?.game).toBe('blubbels');
  });

  it('drops playingSince when not playing', () => {
    expect(sanitizeSession({ ...valid, playing: false })?.playingSince).toBeNull();
  });
});
