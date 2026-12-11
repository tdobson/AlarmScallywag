/**
 * @fileoverview The web alarm's localStorage blob: data saved by an earlier build under an older
 * key is moved to the current key once, and the current key wins when both exist.
 */
import { legacyStorageKeys } from '@/core/storage-keys';
import { fakeStorage } from './alarm-platform-web-fakes';
import {
  createWebPlatformStore,
  WEB_PLATFORM_KEY,
  WEB_PLATFORM_NAME,
} from './alarm-platform-web-store';

const PENDING = { triggerAt: 1_700_000_000_000, kind: 'alarm' };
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
    storage.setItem(oldKey, JSON.stringify({ pending: PENDING }));

    const store = createWebPlatformStore(storage);

    expect(store.load().pending).toEqual(PENDING);
    expect(storage.getItem(oldKey)).toBeNull();
    expect(JSON.parse(storage.getItem(WEB_PLATFORM_KEY) ?? 'null')).toEqual({ pending: PENDING });
  });

  it('prefers the current key and leaves the old ones alone', () => {
    const storage = fakeStorage();
    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify({ pending: null }));
    storage.setItem(NEWER_KEY, JSON.stringify({ pending: PENDING }));
    storage.setItem(OLDER_KEY, JSON.stringify({ pending: PENDING }));

    expect(createWebPlatformStore(storage).load().pending).toBeNull();
    expect(storage.getItem(NEWER_KEY)).not.toBeNull();
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it('prefers the newer of two old prefixes', () => {
    const storage = fakeStorage();
    storage.setItem(NEWER_KEY, JSON.stringify({ pending: PENDING }));
    storage.setItem(OLDER_KEY, JSON.stringify({ pending: null }));

    expect(createWebPlatformStore(storage).load().pending).toEqual(PENDING);
    expect(storage.getItem(NEWER_KEY)).toBeNull();
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it('still reads the old blob when the move fails', () => {
    const storage = fakeStorage();
    storage.setItem(OLDER_KEY, JSON.stringify({ pending: PENDING }));
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    expect(createWebPlatformStore(storage).load().pending).toEqual(PENDING);
    expect(storage.getItem(OLDER_KEY)).not.toBeNull();
  });

  it.each(['evil', 'scallywag'])('reads the old sound id %p as the bundled sound', (sound) => {
    const storage = fakeStorage();
    storage.setItem(OLDER_KEY, JSON.stringify({ defaults: { volume: 0.5, vibrate: true, sound } }));

    expect(createWebPlatformStore(storage).load().defaults.sound).toBe('classic');
  });
});
