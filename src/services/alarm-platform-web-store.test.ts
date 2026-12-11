/**
 * @fileoverview The web alarm's localStorage blob: data saved by an earlier build under an older
 * key is moved to the current key once, the current key wins when both exist, and the one pending
 * ring of a blob from before there were several alarms is still read.
 */
import { legacyStorageKeys } from '@/core/storage-keys';
import { fakeStorage } from './alarm-platform-web-fakes';
import {
  createWebPlatformStore,
  WEB_PLATFORM_KEY,
  WEB_PLATFORM_NAME,
} from './alarm-platform-web-store';

const PENDING = { triggerAt: 1_700_000_000_000, kind: 'alarm', alarmId: 'a1', module: 'normal' };
const BLOB = { alarms: [PENDING], snooze: null };
const [NEWER_KEY, OLDER_KEY] = legacyStorageKeys(WEB_PLATFORM_NAME);

describe('web platform store keys', () => {
  it('uses the current key, and knows both older prefixes', () => {
    expect(WEB_PLATFORM_KEY).toBe('wakeypop:web-platform:v1');
    expect(NEWER_KEY).toBe('alarmscallywag:web-platform:v1');
    expect(OLDER_KEY).toBe('evilalarm:web-platform:v1');
  });

  it.each([
    ['newer', NEWER_KEY],
    ['older', OLDER_KEY],
  ])('moves a blob saved under the %s prefix to the current key', (_, oldKey) => {
    const storage = fakeStorage();
    storage.setItem(oldKey, JSON.stringify(BLOB));

    const store = createWebPlatformStore(storage);

    expect(store.load().alarms).toEqual([PENDING]);
    expect(storage.getItem(oldKey)).toBeNull();
    expect(JSON.parse(storage.getItem(WEB_PLATFORM_KEY) ?? 'null')).toEqual(BLOB);
  });

  it('prefers the current key and leaves the old ones alone', () => {
    const storage = fakeStorage();
    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify({ alarms: [] }));
    storage.setItem(NEWER_KEY, JSON.stringify(BLOB));
    storage.setItem(OLDER_KEY, JSON.stringify(BLOB));

    expect(createWebPlatformStore(storage).load().alarms).toEqual([]);
    expect(storage.getItem(NEWER_KEY)).not.toBeNull();
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it('prefers the newer of two old prefixes', () => {
    const storage = fakeStorage();
    storage.setItem(NEWER_KEY, JSON.stringify(BLOB));
    storage.setItem(OLDER_KEY, JSON.stringify({ alarms: [] }));

    expect(createWebPlatformStore(storage).load().alarms).toEqual([PENDING]);
    expect(storage.getItem(NEWER_KEY)).toBeNull();
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it('still reads the old blob when the move fails', () => {
    const storage = fakeStorage();
    storage.setItem(OLDER_KEY, JSON.stringify(BLOB));
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    expect(createWebPlatformStore(storage).load().alarms).toEqual([PENDING]);
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it('reads the one pending ring of an older blob as the snooze or a schedule of one', () => {
    const old = { triggerAt: 1_700_000_000_000 };
    const storage = fakeStorage();
    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify({ pending: { ...old, kind: 'snooze' } }));
    expect(createWebPlatformStore(storage).load()).toMatchObject({
      alarms: [],
      snooze: { ...old, kind: 'snooze', alarmId: null, module: null },
    });

    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify({ pending: { ...old, kind: 'alarm' } }));
    expect(createWebPlatformStore(storage).load()).toMatchObject({
      alarms: [{ ...old, kind: 'alarm', alarmId: null, module: null }],
      snooze: null,
    });
  });

  it('keeps the schedule sorted and drops entries that are not alarms', () => {
    const storage = fakeStorage();
    const later = { ...PENDING, triggerAt: PENDING.triggerAt + 1000 };
    const blob = { alarms: [later, 'junk', { ...PENDING, kind: 'snooze' }, PENDING] };
    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify(blob));

    expect(createWebPlatformStore(storage).load().alarms).toEqual([PENDING, later]);
  });

  it.each(['evil', 'scallywag'])('reads the old sound id %p as the bundled sound', (sound) => {
    const storage = fakeStorage();
    storage.setItem(OLDER_KEY, JSON.stringify({ defaults: { volume: 0.5, vibrate: true, sound } }));

    expect(createWebPlatformStore(storage).load().defaults.sound).toBe('classic');
  });
});
