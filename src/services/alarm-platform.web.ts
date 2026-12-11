/**
 * @fileoverview AlarmPlatform on the web: the alarm lives in the open tab.
 *
 * A 1 s check compares the clock with the trigger time (robust to throttled timers and sleep);
 * when it is due the tab starts ringing with the configure() options and tells the app through
 * onRing. The pending alarm and a ring in progress are kept in localStorage, so reloading the page
 * keeps both. There are no background alarms: closing the tab means no alarm, and
 * getCapabilities() says so with backgroundAlarms: false.
 */
import { APP_NAME } from '@/constants/brand';
import type {
  AlarmKind,
  AlarmPlatform,
  PlatformCapabilities,
  RingingState,
  RingOptions,
} from '@/types/platform.types';

import { createPollingScheduler } from './alarm-platform-scheduler';
import { createRingListeners, MAX_RESUME_AGE_MS, NOT_RINGING } from './alarm-platform-shared';
import { createBrowserEnv, type WebAlarmEnv } from './alarm-platform-web-env';
import { createWebRinger } from './alarm-platform-web-ringer';
import { createWebPlatformStore } from './alarm-platform-web-store';

/**
 * exactAlarms and fullScreenIntent are Android ideas with no web equivalent; they are reported as
 * true so the UI does not ask for them.
 */
function capabilitiesOf(env: WebAlarmEnv): PlatformCapabilities {
  return {
    backgroundAlarms: false,
    exactAlarms: true,
    fullScreenIntent: true,
    notifications: env.notificationPermission() === 'granted',
  };
}

/** Unlocks audio on gestures until it works (browsers block sound before the first interaction). */
function unlockAudioOnGestures(env: WebAlarmEnv): void {
  const stop = env.onUserGesture(() => {
    env.sound.unlock();
    if (env.sound.unlocked) {
      stop();
    }
  });
}

export function createWebAlarmPlatform(env: WebAlarmEnv): AlarmPlatform {
  const store = createWebPlatformStore(env.storage);
  const saved = store.load();
  const listeners = createRingListeners();
  const ringer = createWebRinger(env);
  let defaults = saved.defaults;
  let state: RingingState = { ...NOT_RINGING };

  const ring = (options: RingOptions, kind: AlarmKind, startedAt: number) => {
    state = { ringing: true, startedAt, kind, test: options.test };
    store.update({ ring: options.test ? null : { startedAt, kind } });
    ringer.start(options);
  };

  const scheduler = createPollingScheduler({
    now: env.now,
    initial: saved.pending,
    onChange: (pending) => store.update({ pending }),
    onFire(alarm) {
      const startedAt = env.now();
      ring({ ...defaults, test: false }, alarm.kind, startedAt);
      listeners.emit({ kind: alarm.kind, startedAt });
    },
    onMissed(alarm) {
      console.warn(`${APP_NAME}: the alarm was missed (was the computer asleep?)`, alarm);
    },
  });

  // A real ring that was going when the page was closed or reloaded carries on.
  if (saved.ring && env.now() - saved.ring.startedAt <= MAX_RESUME_AGE_MS) {
    ring({ ...defaults, test: false }, saved.ring.kind, saved.ring.startedAt);
  } else if (saved.ring) {
    store.update({ ring: null });
  }

  unlockAudioOnGestures(env);

  return {
    kind: 'web',
    async configure(options) {
      // timeoutMs is left out: the tab rings with the app's JS running, so the session's tick
      // gives up. It is the Android ring service that needs it.
      defaults = { volume: options.volume, vibrate: options.vibrate, sound: options.sound };
      store.update({ defaults });
    },
    async scheduleAlarm(triggerAt, kind) {
      scheduler.schedule({ triggerAt, kind });
    },
    async cancelAlarm() {
      scheduler.cancel();
    },
    async startRinging(options) {
      ring(options, 'alarm', env.now());
    },
    async updateRinging(output) {
      ringer.update(output);
    },
    async stopRinging() {
      ringer.stop();
      state = { ...NOT_RINGING };
      store.update({ ring: null });
    },
    async getRingingState() {
      return { ...state };
    },
    onRing(listener) {
      return listeners.add(listener);
    },
    async getCapabilities() {
      return capabilitiesOf(env);
    },
    async requestPermissions() {
      // Usually called from a button press: a good moment to unlock audio as well.
      env.sound.unlock();
      if (env.notificationPermission() === 'default') {
        await env.requestNotificationPermission();
      }
      return capabilitiesOf(env);
    },
    async openSettings() {
      // A page cannot open the browser's settings.
    },
  };
}

let instance: AlarmPlatform | null = null;

/** The app-wide AlarmPlatform (created on first use). */
export function getAlarmPlatform(): AlarmPlatform {
  instance ??= createWebAlarmPlatform(createBrowserEnv());
  return instance;
}
