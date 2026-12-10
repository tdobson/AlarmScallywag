/**
 * @fileoverview The browser APIs the web alarm uses, behind one small interface so the alarm logic
 * can be tested with fakes: clock, localStorage, WebAudio, navigator.vibrate, Notification, page
 * visibility, the leave-page prompt and user gestures.
 */

import { type AlarmSound, createWebAudioSound } from './alarm-platform-web-sound';
import type { KeyValueStore } from './alarm-platform-web-store';

export type NotificationState = NotificationPermission | 'unsupported';

export interface WebNotice {
  close(): void;
}

export interface WebAlarmEnv {
  now(): number;
  storage: KeyValueStore | null;
  sound: AlarmSound;
  /** navigator.vibrate, or null where there is no vibration API. */
  vibrate: ((ms: number) => void) | null;
  notificationPermission(): NotificationState;
  requestNotificationPermission(): Promise<NotificationState>;
  /** Shows a system notification if permission was granted; null otherwise. */
  showNotification(title: string, body: string): WebNotice | null;
  isPageHidden(): boolean;
  /** Each subscription returns its unsubscribe function. */
  onVisibilityChange(listener: () => void): () => void;
  /** Ask the user to confirm before leaving or reloading the page, until the returned function runs. */
  blockUnload(): () => void;
  /** Taps, clicks and key presses: the events that let a page start audio. */
  onUserGesture(listener: () => void): () => void;
}

/** Events that count as user activation for audio in current browsers (pointerdown is mouse only). */
const GESTURE_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;
const NOTIFICATION_TAG = 'alarm-scallywag';
const NOOP = () => {};

const hasWindow = () =>
  typeof window !== 'undefined' && typeof window.addEventListener === 'function';
const hasDocument = () => typeof document !== 'undefined';
const hasNotification = () => typeof Notification !== 'undefined';

/** Metro turns an asset require into its URL on the web (a string, or { uri } for images). */
export function assetUrl(asset: unknown): string | null {
  if (typeof asset === 'string') {
    return asset;
  }
  if (typeof asset === 'object' && asset !== null) {
    const record = asset as { uri?: unknown; default?: unknown };
    if (typeof record.uri === 'string') {
      return record.uri;
    }
    if (record.default !== undefined) {
      return assetUrl(record.default);
    }
  }
  return null;
}

function localStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    // Some browsers throw on access when storage is blocked.
    return null;
  }
}

function browserVibrate(): ((ms: number) => void) | null {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return null;
  }
  return (ms) => {
    navigator.vibrate(ms);
  };
}

function showNotification(title: string, body: string): WebNotice | null {
  if (!hasNotification() || Notification.permission !== 'granted') {
    return null;
  }
  try {
    const notice = new Notification(title, {
      body,
      tag: NOTIFICATION_TAG,
      requireInteraction: true,
    });
    notice.onclick = () => {
      window.focus();
      notice.close();
    };
    return notice;
  } catch {
    // Android Chrome only allows notifications through a service worker.
    return null;
  }
}

async function requestNotificationPermission(): Promise<NotificationState> {
  if (!hasNotification()) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function listen(target: EventTarget, events: readonly string[], listener: () => void): () => void {
  for (const event of events) {
    target.addEventListener(event, listener, true);
  }
  return () => {
    for (const event of events) {
      target.removeEventListener(event, listener, true);
    }
  };
}

function blockUnload(): () => void {
  if (!hasWindow()) {
    return NOOP;
  }
  const handler = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    // Older browsers show the prompt only when returnValue is set.
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', handler);
  return () => window.removeEventListener('beforeunload', handler);
}

export function createBrowserEnv(): WebAlarmEnv {
  // A static require so Metro bundles the file; on the web it evaluates to the file's URL.
  const soundUrl = assetUrl(require('../../assets/sounds/alarm-scallywag.wav'));
  return {
    now: () => Date.now(),
    storage: localStore(),
    sound: createWebAudioSound(soundUrl),
    vibrate: browserVibrate(),
    notificationPermission: () => (hasNotification() ? Notification.permission : 'unsupported'),
    requestNotificationPermission,
    showNotification,
    isPageHidden: () => hasDocument() && document.visibilityState === 'hidden',
    onVisibilityChange: (listener) =>
      hasDocument() ? listen(document, ['visibilitychange'], listener) : NOOP,
    blockUnload,
    onUserGesture: (listener) => (hasWindow() ? listen(window, GESTURE_EVENTS, listener) : NOOP),
  };
}
