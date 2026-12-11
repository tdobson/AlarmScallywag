/**
 * @fileoverview The web AlarmPlatform against a fake browser: scheduling on the wall clock,
 * persistence across reloads, ringing (sound, vibration, notification, leave-page prompt) and
 * permissions. jest-expo runs as iOS, so the .web.ts file is imported directly.
 */
import type { RingOptions, ScheduledRing } from '@/types/platform.types';
import { createWebAlarmPlatform } from './alarm-platform.web';
import { MAX_RESUME_AGE_MS } from './alarm-platform-shared';
import { fakeEnv, fakeStorage, fakeStorageFrom } from './alarm-platform-web-fakes';
import { NOTICE_BODY, NOTICE_TITLE } from './alarm-platform-web-ringer';
import { type KeyValueStore, WEB_PLATFORM_KEY } from './alarm-platform-web-store';

const START = Date.UTC(2026, 11, 10, 6, 0, 0);

const RING: Omit<RingOptions, 'test'> = { volume: 0.6, vibrate: false, sound: 'classic' };

const SOURCE = { alarmId: 'a1', module: 'normal' } as const;

/** One ring of the schedule, for the alarm in SOURCE. */
function ringAt(triggerAt: number): ScheduledRing[] {
  return [{ ...SOURCE, triggerAt, repeating: false, label: '' }];
}

describe('web AlarmPlatform', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('scheduling', () => {
    it('rings with the configured options when the alarm is due and tells the listeners', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      const onRing = jest.fn();
      platform.onRing(onRing);
      await platform.configure(RING);

      await platform.scheduleAlarms(ringAt(START + 10_000));
      jest.advanceTimersByTime(9000);
      expect(onRing).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1000);

      expect(onRing).toHaveBeenCalledWith({ kind: 'alarm', startedAt: START + 10_000, ...SOURCE });
      expect(fake.sound.start).toHaveBeenCalledWith(0.6);
      await expect(platform.getRingingState()).resolves.toEqual({
        ringing: true,
        startedAt: START + 10_000,
        kind: 'alarm',
        test: false,
        ...SOURCE,
      });
    });

    it('reports a snooze as a snooze, for its alarm', async () => {
      const { env } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      const onRing = jest.fn();
      platform.onRing(onRing);

      await platform.scheduleSnooze(START + 1000, SOURCE);
      jest.advanceTimersByTime(1000);

      expect(onRing).toHaveBeenCalledWith({ kind: 'snooze', startedAt: START + 1000, ...SOURCE });
    });

    it('does not ring once cancelled, and unsubscribed listeners hear nothing', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      const onRing = jest.fn();
      const unsubscribe = platform.onRing(onRing);

      await platform.scheduleAlarms(ringAt(START + 1000));
      await platform.scheduleSnooze(START + 2000, SOURCE);
      await platform.scheduleAlarms([]);
      await platform.cancelSnooze();
      jest.advanceTimersByTime(5000);
      unsubscribe();

      expect(fake.sound.start).not.toHaveBeenCalled();
      expect(onRing).not.toHaveBeenCalled();
    });

    it('keeps the schedule, the snooze and the ring options across a reload', async () => {
      const storage = fakeStorage();
      const first = createWebAlarmPlatform(fakeEnv(storage).env);
      await first.configure({ volume: 0.3, vibrate: true, sound: 'classic' });
      await first.scheduleAlarms(ringAt(START + 4000));
      await first.scheduleSnooze(START + 60_000, { alarmId: 'b2', module: 'movement' });

      const { env, fake } = fakeEnv(storage);
      const reloaded = createWebAlarmPlatform(env);
      const onRing = jest.fn();
      reloaded.onRing(onRing);
      jest.advanceTimersByTime(4000);

      expect(onRing).toHaveBeenCalledTimes(1);
      expect(onRing).toHaveBeenLastCalledWith(expect.objectContaining(SOURCE));
      expect(fake.sound.start).toHaveBeenCalledWith(0.3);
      expect(fake.vibrate).toHaveBeenCalledWith(900);
      await reloaded.stopRinging();
      jest.advanceTimersByTime(56_000);
      expect(onRing).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'snooze', alarmId: 'b2', module: 'movement' }),
      );
    });

    it('survives garbage in storage', async () => {
      const storage = fakeStorage();
      storage.setItem(WEB_PLATFORM_KEY, '{not json');
      const platform = createWebAlarmPlatform(fakeEnv(storage).env);

      await expect(platform.getRingingState()).resolves.toMatchObject({ ringing: false });
    });
  });

  describe('ringing', () => {
    it('a real ring blocks leaving the page and shows a notification while hidden', async () => {
      const { env, fake } = fakeEnv();
      fake.hidden = true;
      const platform = createWebAlarmPlatform(env);

      await platform.scheduleAlarms(ringAt(START + 1000));
      jest.advanceTimersByTime(1000);

      expect(fake.blockUnload).toHaveBeenCalledTimes(1);
      expect(fake.showNotification).toHaveBeenCalledWith(NOTICE_TITLE, NOTICE_BODY);
      fake.setHidden(false);
      expect(fake.notice.close).toHaveBeenCalled();

      await platform.stopRinging();
      expect(fake.unblock).toHaveBeenCalled();
      expect(fake.sound.stop).toHaveBeenCalled();
      await expect(platform.getRingingState()).resolves.toMatchObject({ ringing: false });
    });

    it('shows the notification when the page is hidden later in the ring', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);

      await platform.scheduleAlarms(ringAt(START + 1000));
      jest.advanceTimersByTime(1000);
      expect(fake.showNotification).not.toHaveBeenCalled();
      fake.setHidden(true);

      expect(fake.showNotification).toHaveBeenCalledTimes(1);
    });

    it('a test ring can be left freely and shows no notification', async () => {
      const { env, fake } = fakeEnv();
      fake.hidden = true;
      const platform = createWebAlarmPlatform(env);

      await platform.startRinging({ ...RING, test: true });

      expect(fake.blockUnload).not.toHaveBeenCalled();
      expect(fake.showNotification).not.toHaveBeenCalled();
      await expect(platform.getRingingState()).resolves.toMatchObject({
        ringing: true,
        test: true,
      });
    });

    it('pauses and resumes the sound and the vibration', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      await platform.startRinging({ ...RING, vibrate: true, test: true });
      expect(fake.vibrate).toHaveBeenCalledWith(900);

      await platform.updateRinging({ playing: false, volume: 0.2, vibrate: true });
      expect(fake.sound.update).toHaveBeenLastCalledWith(false, 0.2);
      expect(fake.vibrate).toHaveBeenLastCalledWith(0);

      fake.vibrate.mockClear();
      jest.advanceTimersByTime(5000);
      expect(fake.vibrate).not.toHaveBeenCalled();

      await platform.updateRinging({ playing: true, volume: 0.4, vibrate: true });
      expect(fake.sound.update).toHaveBeenLastCalledWith(true, 0.4);
      expect(fake.vibrate).toHaveBeenCalledWith(900);
    });

    it('repeats the 900 ms buzz every 1.9 s without restarting it on every update', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      await platform.startRinging({ ...RING, vibrate: true, test: true });
      fake.vibrate.mockClear();

      jest.advanceTimersByTime(1000);
      await platform.updateRinging({ playing: true, volume: 0.5, vibrate: true });
      expect(fake.vibrate).not.toHaveBeenCalled();
      jest.advanceTimersByTime(900);

      expect(fake.vibrate).toHaveBeenCalledTimes(1);
      expect(fake.vibrate).toHaveBeenCalledWith(900);
    });

    it('vibrates instead when the sound cannot play', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);
      await platform.startRinging({ ...RING, vibrate: false, test: true });
      expect(fake.vibrate).not.toHaveBeenCalled();

      fake.sound.fail();

      expect(fake.vibrate).toHaveBeenCalledWith(900);
    });

    it('ignores updates when nothing rings', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);

      await platform.updateRinging({ playing: true, volume: 1, vibrate: true });

      expect(fake.sound.update).not.toHaveBeenCalled();
      expect(fake.vibrate).not.toHaveBeenCalled();
    });
  });

  describe('reloading during a ring', () => {
    it('carries on with a real ring, keeping its start time', async () => {
      const storage = fakeStorage();
      const first = createWebAlarmPlatform(fakeEnv(storage).env);
      await first.scheduleAlarms(ringAt(START + 1000));
      jest.advanceTimersByTime(1000);

      jest.advanceTimersByTime(30_000);
      const { env, fake } = fakeEnv(storage);
      const reloaded = createWebAlarmPlatform(env);

      expect(fake.sound.start).toHaveBeenCalledTimes(1);
      await expect(reloaded.getRingingState()).resolves.toEqual({
        ringing: true,
        startedAt: START + 1000,
        kind: 'alarm',
        test: false,
        ...SOURCE,
      });
    });

    /** Rings a real alarm in one "tab" and returns the shared storage. */
    async function ringInFirstTab(storage = fakeStorage()) {
      const first = createWebAlarmPlatform(fakeEnv(storage).env);
      await first.scheduleAlarms(ringAt(Date.now() + 1000));
      jest.advanceTimersByTime(1000);
      return { storage, first };
    }

    function reload(storage: KeyValueStore) {
      const { env, fake } = fakeEnv(fakeStorageFrom(storage));
      return { platform: createWebAlarmPlatform(env), fake };
    }

    it('does not resume a ring that was stopped', async () => {
      const { storage, first } = await ringInFirstTab();
      await first.stopRinging();

      const { fake } = reload(storage);

      expect(fake.sound.start).not.toHaveBeenCalled();
    });

    it('does not resume a test ring', async () => {
      const storage = fakeStorage();
      const first = createWebAlarmPlatform(fakeEnv(storage).env);
      await first.startRinging({ ...RING, test: true });

      const { platform, fake } = reload(storage);

      expect(fake.sound.start).not.toHaveBeenCalled();
      await expect(platform.getRingingState()).resolves.toMatchObject({ ringing: false });
    });

    it('forgets a ring that is too old', async () => {
      const { storage } = await ringInFirstTab();
      jest.setSystemTime(Date.now() + MAX_RESUME_AGE_MS + 1);

      const { fake } = reload(storage);

      expect(fake.sound.start).not.toHaveBeenCalled();
    });
  });

  describe('permissions and audio unlock', () => {
    it('asks for notification permission once and reports it', async () => {
      const { env, fake } = fakeEnv();
      const platform = createWebAlarmPlatform(env);

      await expect(platform.getCapabilities()).resolves.toEqual({
        backgroundAlarms: false,
        exactAlarms: true,
        fullScreenIntent: true,
        notifications: false,
      });
      await expect(platform.requestPermissions()).resolves.toMatchObject({ notifications: true });
      await platform.requestPermissions();

      expect(fake.requestNotificationPermission).toHaveBeenCalledTimes(1);
      expect(fake.sound.unlock).toHaveBeenCalled();
    });

    it('does not ask again once the user said no', async () => {
      const { env, fake } = fakeEnv();
      fake.permission = 'denied';
      const platform = createWebAlarmPlatform(env);

      await expect(platform.requestPermissions()).resolves.toMatchObject({ notifications: false });
      expect(fake.requestNotificationPermission).not.toHaveBeenCalled();
    });

    it('unlocks audio on user gestures until it works', () => {
      const { env, fake } = fakeEnv();
      createWebAlarmPlatform(env);

      fake.gesture();
      expect(fake.sound.unlock).toHaveBeenCalledTimes(1);
      expect(fake.gestureListeners.size).toBe(1);

      fake.sound.unlocked = true;
      fake.gesture();
      expect(fake.sound.unlock).toHaveBeenCalledTimes(2);
      expect(fake.gestureListeners.size).toBe(0);
    });

    it('opening settings does nothing on the web', async () => {
      const platform = createWebAlarmPlatform(fakeEnv().env);

      await expect(platform.openSettings('notifications')).resolves.toBeUndefined();
      expect(platform.kind).toBe('web');
    });
  });
});
