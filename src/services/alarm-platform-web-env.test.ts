/**
 * @fileoverview The browser environment: asset URLs, and graceful no-ops where browser APIs are
 * missing (Jest runs without a DOM).
 */
import { assetUrl, createBrowserEnv } from './alarm-platform-web-env';

describe('assetUrl', () => {
  it('accepts the shapes Metro gives an asset require', () => {
    expect(assetUrl('/assets/assets/sounds/alarm-scallywag.abc123.wav')).toBe(
      '/assets/assets/sounds/alarm-scallywag.abc123.wav',
    );
    expect(assetUrl({ uri: '/a.wav', width: undefined })).toBe('/a.wav');
    expect(assetUrl({ default: '/b.wav' })).toBe('/b.wav');
  });

  it('returns null for anything else', () => {
    expect(assetUrl(42)).toBeNull();
    expect(assetUrl(null)).toBeNull();
    expect(assetUrl({ testUri: 'x' })).toBeNull();
  });
});

describe('createBrowserEnv without browser APIs', () => {
  it('degrades to safe no-ops', async () => {
    const env = createBrowserEnv();

    expect(env.notificationPermission()).toBe('unsupported');
    await expect(env.requestNotificationPermission()).resolves.toBe('unsupported');
    expect(env.showNotification('AlarmScallywag', 'Wake up')).toBeNull();
    expect(env.isPageHidden()).toBe(false);
    expect(() => env.blockUnload()()).not.toThrow();
    expect(() => env.onUserGesture(() => {})()).not.toThrow();
    expect(() => env.onVisibilityChange(() => {})()).not.toThrow();
    expect(env.now()).toBeGreaterThan(0);
  });
});

describe('createBrowserEnv with browser APIs', () => {
  const scope = globalThis as Record<string, unknown>;

  afterEach(() => {
    delete scope.Notification;
  });

  it('shows a tagged notification only when permission was granted', () => {
    const created: Array<{ title: string; options: NotificationOptions }> = [];
    class FakeNotification {
      static permission: NotificationPermission = 'granted';
      onclick: (() => void) | null = null;
      constructor(title: string, options: NotificationOptions) {
        created.push({ title, options });
      }
      close() {}
    }
    scope.Notification = FakeNotification;
    const env = createBrowserEnv();

    expect(env.notificationPermission()).toBe('granted');
    expect(env.showNotification('AlarmScallywag', 'Wake up')).not.toBeNull();
    FakeNotification.permission = 'denied';
    expect(env.showNotification('AlarmScallywag', 'Wake up')).toBeNull();

    expect(created).toEqual([
      {
        title: 'AlarmScallywag',
        options: { body: 'Wake up', tag: 'alarm-scallywag', requireInteraction: true },
      },
    ]);
  });
});
