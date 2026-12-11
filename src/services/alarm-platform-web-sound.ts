/**
 * @fileoverview The alarm sound on the web: assets/sounds/classic-alarm.wav decoded once and
 * looped through a GainNode with WebAudio.
 *
 * Browsers only let a page make sound after the user has interacted with it, so unlock() has to
 * be called from a tap or key press; until then the alarm rings silently (the tab title, the
 * notification and the vibration still work). Pausing ramps the gain to zero instead of stopping
 * the loop, so there are no clicks and resuming is instant.
 */
import { APP_NAME } from '@/constants/brand';

export interface AlarmSound {
  /** True once the AudioContext is running (a gesture has unlocked it). */
  readonly unlocked: boolean;
  /** True once the sound could not be loaded or there is no WebAudio. */
  readonly failed: boolean;
  /** Call from a user gesture: resumes the AudioContext and preloads the sound. */
  unlock(): void;
  /** Starts the loop at `volume` (0..1), or keeps it going and changes the volume. */
  start(volume: number): void;
  update(playing: boolean, volume: number): void;
  stop(): void;
  /** Called once when the sound turns out to be unplayable. Returns unsubscribe. */
  onFailure(listener: () => void): () => void;
}

export interface AudioDeps {
  createContext(): AudioContext | null;
  fetchArrayBuffer(url: string): Promise<ArrayBuffer>;
}

/** Gain changes ease in over about three time constants (30 ms): no clicks. */
const GAIN_TIME_CONSTANT_S = 0.01;
const STOP_DELAY_S = 0.05;

const clampVolume = (volume: number) =>
  Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;

export function browserAudioDeps(): AudioDeps {
  return {
    createContext() {
      const scope = globalThis as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Context = scope.AudioContext ?? scope.webkitAudioContext;
      if (!Context) {
        return null;
      }
      try {
        return new Context();
      } catch {
        return null;
      }
    },
    async fetchArrayBuffer(url) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Alarm sound ${url}: HTTP ${response.status}`);
      }
      return response.arrayBuffer();
    },
  };
}

interface Wanted {
  on: boolean;
  playing: boolean;
  volume: number;
}

export function createWebAudioSound(
  url: string | null,
  deps: AudioDeps = browserAudioDeps(),
): AlarmSound {
  let audio: AudioContext | null = null;
  let gain: GainNode | null = null;
  let buffer: AudioBuffer | null = null;
  let loading: Promise<AudioBuffer | null> | null = null;
  let source: AudioBufferSourceNode | null = null;
  let wanted: Wanted = { on: false, playing: false, volume: 0 };
  let failed = false;
  const failureListeners = new Set<() => void>();

  const fail = (error: unknown) => {
    if (failed) {
      return;
    }
    failed = true;
    console.warn(`${APP_NAME}: the alarm sound cannot play`, error);
    for (const listener of [...failureListeners]) {
      listener();
    }
  };

  const context = (): AudioContext | null => {
    if (audio || failed) {
      return audio;
    }
    audio = deps.createContext();
    if (!audio) {
      fail(new Error('No WebAudio in this browser'));
      return null;
    }
    gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(audio.destination);
    return audio;
  };

  const decode = async (ctx: AudioContext): Promise<AudioBuffer> => {
    if (!url) {
      throw new Error('No URL for the alarm sound');
    }
    return ctx.decodeAudioData(await deps.fetchArrayBuffer(url));
  };

  const load = (ctx: AudioContext): Promise<AudioBuffer | null> => {
    if (buffer) {
      return Promise.resolve(buffer);
    }
    loading ??= decode(ctx).then(
      (decoded) => {
        buffer = decoded;
        return decoded;
      },
      (error: unknown) => {
        loading = null;
        fail(error);
        return null;
      },
    );
    return loading;
  };

  const applyGain = () => {
    if (!audio || !gain) {
      return;
    }
    const target = wanted.on && wanted.playing ? clampVolume(wanted.volume) : 0;
    gain.gain.setTargetAtTime(target, audio.currentTime, GAIN_TIME_CONSTANT_S);
  };

  const startLoop = (ctx: AudioContext, decoded: AudioBuffer) => {
    if (source || !wanted.on || !gain) {
      return;
    }
    source = ctx.createBufferSource();
    source.buffer = decoded;
    source.loop = true;
    source.connect(gain);
    source.start();
  };

  const resume = (ctx: AudioContext) => {
    ctx.resume().catch(() => {
      // Still locked: the next user gesture calls unlock() again.
    });
  };

  return {
    get unlocked() {
      return audio?.state === 'running';
    },
    get failed() {
      return failed;
    },
    unlock() {
      const ctx = context();
      if (!ctx) {
        return;
      }
      resume(ctx);
      void load(ctx);
    },
    start(volume) {
      wanted = { on: true, playing: true, volume };
      const ctx = context();
      if (!ctx) {
        return;
      }
      resume(ctx);
      applyGain();
      void load(ctx).then((decoded) => {
        if (decoded) {
          startLoop(ctx, decoded);
        }
      });
    },
    update(playing, volume) {
      wanted = { ...wanted, playing, volume };
      applyGain();
    },
    stop() {
      wanted = { on: false, playing: false, volume: 0 };
      applyGain();
      if (source && audio) {
        source.stop(audio.currentTime + STOP_DELAY_S);
      }
      source = null;
    },
    onFailure(listener) {
      failureListeners.add(listener);
      return () => {
        failureListeners.delete(listener);
      };
    },
  };
}
