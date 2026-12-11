/**
 * @fileoverview What a ringing alarm does in the browser: the looping sound, the vibration, and
 * for a real (non-test) alarm a system notification while the page is hidden plus a "leave this
 * page?" prompt. If the sound cannot play, it vibrates instead (backend.cpp did the same).
 */
import { APP_NAME } from '@/constants/brand';
import type { RingOptions } from '@/types/platform.types';

import { applyVibration, createVibrationLoop } from './alarm-platform-shared';
import type { WebAlarmEnv, WebNotice } from './alarm-platform-web-env';

export interface WebRinger {
  start(options: RingOptions): void;
  update(output: { playing: boolean; volume: number; vibrate: boolean }): void;
  stop(): void;
}

export const NOTICE_TITLE = APP_NAME;
export const NOTICE_BODY = `Wake up! Come back to ${APP_NAME} to turn the alarm off.`;

interface RingerState {
  active: boolean;
  playing: boolean;
  vibrate: boolean;
}

export function createWebRinger(env: WebAlarmEnv): WebRinger {
  const { vibrate } = env;
  const vibration = vibrate ? createVibrationLoop(vibrate, () => vibrate(0)) : null;
  let state: RingerState = { active: false, playing: false, vibrate: false };
  let notice: WebNotice | null = null;
  let watchers: Array<() => void> = [];

  const syncVibration = () => {
    const wantsVibration = state.vibrate || env.sound.failed;
    applyVibration(vibration, state.active && state.playing && wantsVibration);
  };

  const syncNotice = () => {
    if (env.isPageHidden()) {
      notice ??= env.showNotification(NOTICE_TITLE, NOTICE_BODY);
      return;
    }
    notice?.close();
    notice = null;
  };

  const unwatch = () => {
    for (const stop of watchers) {
      stop();
    }
    watchers = [];
    notice?.close();
    notice = null;
  };

  const watchPage = () => {
    watchers = [env.blockUnload(), env.onVisibilityChange(syncNotice)];
    syncNotice();
  };

  env.sound.onFailure(syncVibration);

  return {
    start(options) {
      unwatch();
      vibration?.stop();
      state = { active: true, playing: true, vibrate: options.vibrate };
      env.sound.start(options.volume);
      syncVibration();
      if (!options.test) {
        watchPage();
      }
    },
    update(output) {
      if (!state.active) {
        return;
      }
      state = { active: true, playing: output.playing, vibrate: output.vibrate };
      env.sound.update(output.playing, output.volume);
      syncVibration();
    },
    stop() {
      state = { active: false, playing: false, vibrate: false };
      env.sound.stop();
      vibration?.stop();
      unwatch();
    },
  };
}
