/**
 * @fileoverview Persistence round trips and the sanitisers: whatever is stored, loading never
 * throws and never returns something the app cannot use.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { startSession } from '@/core/alarm/session';
import { defaultAppData } from '@/core/alarm/settings';
import {
  clearSession,
  loadAppData,
  loadSession,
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
    await AsyncStorage.setItem('evilalarm:data:v1', '{not json');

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
    await AsyncStorage.setItem('evilalarm:session:v1', '[1, 2');

    expect(await loadSession()).toBeNull();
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

  it('drops playingSince when not playing', () => {
    expect(sanitizeSession({ ...valid, playing: false })?.playingSince).toBeNull();
  });
});
