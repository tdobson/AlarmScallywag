/**
 * @fileoverview Coalesces bursts of saves (typing a time, a settings stepper) into one write
 * of the latest value. Writes never overlap, so an older value can never land after a newer one.
 */
import { APP_NAME } from '@/constants/brand';

export interface SaveCoalescer<T> {
  /** Remember the latest value and write it after the delay (the delay is not restarted). */
  schedule(value: T): void;
  /** Write the waiting value now (app going to the background, unmount). */
  flush(): Promise<void>;
  /** Resolves when every write started so far has finished. */
  idle(): Promise<void>;
}

export function createSaveCoalescer<T>(
  write: (value: T) => Promise<void>,
  delayMs: number,
): SaveCoalescer<T> {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  const writeSafely = async (value: T) => {
    try {
      await write(value);
    } catch (error) {
      console.warn(`${APP_NAME}: could not save data`, error);
    }
  };

  const flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (pending !== null) {
      const { value } = pending;
      pending = null;
      chain = chain.then(() => writeSafely(value));
    }
    return chain;
  };

  return {
    schedule(value) {
      pending = { value };
      timer ??= setTimeout(() => {
        void flush();
      }, delayMs);
    },
    flush,
    idle: () => chain,
  };
}
