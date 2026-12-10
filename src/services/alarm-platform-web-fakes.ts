/**
 * @fileoverview Test fakes for the web alarm: an in-memory localStorage, a scriptable alarm sound
 * and a fake browser (visibility, notifications, gestures, leave-page prompt). Used by
 * alarm-platform.web.test.ts.
 */
import type { NotificationState, WebAlarmEnv } from './alarm-platform-web-env';
import type { AlarmSound } from './alarm-platform-web-sound';
import { type KeyValueStore, WEB_PLATFORM_KEY } from './alarm-platform-web-store';

export function fakeStorage(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

export function fakeStorageFrom(storage: KeyValueStore): ReturnType<typeof fakeStorage> {
  const copy = fakeStorage();
  const raw = storage.getItem(WEB_PLATFORM_KEY);
  if (raw !== null) {
    copy.setItem(WEB_PLATFORM_KEY, raw);
  }
  return copy;
}

export function fakeSound() {
  const failureListeners = new Set<() => void>();
  const sound = {
    unlocked: false,
    failed: false,
    unlock: jest.fn(),
    start: jest.fn(),
    update: jest.fn(),
    stop: jest.fn(),
    onFailure: jest.fn((listener: () => void) => {
      failureListeners.add(listener);
      return () => failureListeners.delete(listener);
    }),
    fail() {
      sound.failed = true;
      for (const listener of failureListeners) {
        listener();
      }
    },
  };
  return sound satisfies AlarmSound;
}

export function fakeEnv(storage = fakeStorage()) {
  const notice = { close: jest.fn() };
  const visibility = new Set<() => void>();
  const gestures = new Set<() => void>();
  const unblock = jest.fn();
  const fake = {
    hidden: false,
    permission: 'default' as NotificationState,
    storage,
    sound: fakeSound(),
    notice,
    unblock,
    vibrate: jest.fn(),
    blockUnload: jest.fn(() => unblock),
    showNotification: jest.fn(() => notice),
    requestNotificationPermission: jest.fn(async (): Promise<NotificationState> => {
      fake.permission = 'granted';
      return 'granted';
    }),
    setHidden(hidden: boolean) {
      fake.hidden = hidden;
      for (const listener of visibility) {
        listener();
      }
    },
    gesture() {
      for (const listener of [...gestures]) {
        listener();
      }
    },
    gestureListeners: gestures,
  };
  const env: WebAlarmEnv = {
    now: () => Date.now(),
    storage,
    sound: fake.sound,
    vibrate: fake.vibrate,
    notificationPermission: () => fake.permission,
    requestNotificationPermission: fake.requestNotificationPermission,
    showNotification: fake.showNotification,
    isPageHidden: () => fake.hidden,
    onVisibilityChange(listener) {
      visibility.add(listener);
      return () => visibility.delete(listener);
    },
    blockUnload: fake.blockUnload,
    onUserGesture(listener) {
      gestures.add(listener);
      return () => gestures.delete(listener);
    },
  };
  return { env, fake };
}
