/**
 * @fileoverview Persistence round trips and the sanitisers: whatever is stored, loading never
 * throws and never returns something the app cannot use.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { startSession } from '@/core/alarm/session';
import { defaultAppData } from '@/core/alarm/settings';
import {
  clearSession,
  DATA_KEY,
  LEGACY_DATA_KEY,
  LEGACY_SESSION_KEY,
  loadAppData,
  loadSession,
  SESSION_KEY,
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

    expect(await loadAppData()).toEqual(defaultAppData());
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

describe('moving data saved under the EvilAlarm keys', () => {
  it('uses the new keys', () => {
    expect(DATA_KEY).toBe('alarmscallywag:data:v1');
    expect(SESSION_KEY).toBe('alarmscallywag:session:v1');
    expect(LEGACY_DATA_KEY).toBe('evilalarm:data:v1');
    expect(LEGACY_SESSION_KEY).toBe('evilalarm:session:v1');
  });

  it('loads the old app data once, saves it under the new key and removes the old one', async () => {
    const data = { ...defaultAppData(), blubbelsHighScore: 777 };
    await AsyncStorage.setItem(LEGACY_DATA_KEY, JSON.stringify(data));

    expect(await loadAppData()).toEqual(data);
    expect(await AsyncStorage.getItem(LEGACY_DATA_KEY)).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem(DATA_KEY)) ?? 'null')).toEqual(data);
    expect(await loadAppData()).toEqual(data);
  });

  it('prefers the new key and leaves the old one alone when both exist', async () => {
    const current = { ...defaultAppData(), blubbelsHighScore: 900 };
    const old = { ...defaultAppData(), blubbelsHighScore: 100 };
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(current));
    await AsyncStorage.setItem(LEGACY_DATA_KEY, JSON.stringify(old));

    expect(await loadAppData()).toEqual(current);
    expect(await AsyncStorage.getItem(LEGACY_DATA_KEY)).not.toBeNull();
  });

  it('moves a ringing session over too', async () => {
    const session = startSession('blubbels', T0, { test: false });
    await AsyncStorage.setItem(LEGACY_SESSION_KEY, JSON.stringify(session));

    expect(await loadSession()).toEqual(session);
    expect(await AsyncStorage.getItem(LEGACY_SESSION_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(SESSION_KEY)).not.toBeNull();
  });

  it('a stored EvilAlarm sound becomes the AlarmScallywag sound', async () => {
    await AsyncStorage.setItem(
      LEGACY_DATA_KEY,
      JSON.stringify({
        ...defaultAppData(),
        settings: { ...defaultAppData().settings, sound: 'evil' },
      }),
    );

    expect((await loadAppData()).settings.sound).toBe('scallywag');
  });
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
