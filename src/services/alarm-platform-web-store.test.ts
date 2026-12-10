/**
 * @fileoverview The web alarm's localStorage blob: data saved under the EvilAlarm key is moved to
 * the AlarmScallywag key once, and the new key wins when both exist.
 */
import { fakeStorage } from './alarm-platform-web-fakes';
import {
  createWebPlatformStore,
  LEGACY_WEB_PLATFORM_KEY,
  WEB_PLATFORM_KEY,
} from './alarm-platform-web-store';

const PENDING = { triggerAt: 1_700_000_000_000, kind: 'alarm' };

describe('web platform store keys', () => {
  it('uses the AlarmScallywag key', () => {
    expect(WEB_PLATFORM_KEY).toBe('alarmscallywag:web-platform:v1');
    expect(LEGACY_WEB_PLATFORM_KEY).toBe('evilalarm:web-platform:v1');
  });

  it('moves a blob saved under the EvilAlarm key to the new key', () => {
    const storage = fakeStorage();
    storage.setItem(LEGACY_WEB_PLATFORM_KEY, JSON.stringify({ pending: PENDING }));

    const store = createWebPlatformStore(storage);

    expect(store.load().pending).toEqual(PENDING);
    expect(storage.getItem(LEGACY_WEB_PLATFORM_KEY)).toBeNull();
    expect(JSON.parse(storage.getItem(WEB_PLATFORM_KEY) ?? 'null')).toEqual({ pending: PENDING });
  });

  it('prefers the new key and leaves the old one alone', () => {
    const storage = fakeStorage();
    storage.setItem(WEB_PLATFORM_KEY, JSON.stringify({ pending: null }));
    storage.setItem(LEGACY_WEB_PLATFORM_KEY, JSON.stringify({ pending: PENDING }));

    expect(createWebPlatformStore(storage).load().pending).toBeNull();
    expect(storage.getItem(LEGACY_WEB_PLATFORM_KEY)).not.toBeNull();
  });

  it('still reads the old blob when the move fails', () => {
    const storage = fakeStorage();
    storage.setItem(LEGACY_WEB_PLATFORM_KEY, JSON.stringify({ pending: PENDING }));
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    expect(createWebPlatformStore(storage).load().pending).toEqual(PENDING);
    expect(storage.getItem(LEGACY_WEB_PLATFORM_KEY)).not.toBeNull();
  });

  it('reads a stored EvilAlarm sound as the bundled sound', () => {
    const storage = fakeStorage();
    storage.setItem(
      LEGACY_WEB_PLATFORM_KEY,
      JSON.stringify({ defaults: { volume: 0.5, vibrate: true, sound: 'evil' } }),
    );

    expect(createWebPlatformStore(storage).load().defaults.sound).toBe('scallywag');
  });
});
