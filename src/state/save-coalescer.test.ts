/**
 * @fileoverview Bursts of saves become one write of the latest value; flush writes at once.
 */
import { createSaveCoalescer } from './save-coalescer';

describe('createSaveCoalescer', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('writes only the latest value of a burst, once, after the delay', async () => {
    const write = jest.fn(async (_value: number) => undefined);
    const saver = createSaveCoalescer(write, 300);

    saver.schedule(1);
    saver.schedule(2);
    jest.advanceTimersByTime(200);
    saver.schedule(3);
    expect(write).not.toHaveBeenCalled();

    jest.advanceTimersByTime(100);
    await saver.idle();

    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(3);
  });

  it('flush writes the waiting value at once and cancels the timer', async () => {
    const write = jest.fn(async (_value: string) => undefined);
    const saver = createSaveCoalescer(write, 300);

    saver.schedule('a');
    await saver.flush();
    jest.advanceTimersByTime(1000);
    await saver.idle();

    expect(write.mock.calls).toEqual([['a']]);
  });

  it('flush with nothing waiting writes nothing', async () => {
    const write = jest.fn(async (_value: string) => undefined);

    await createSaveCoalescer(write, 300).flush();

    expect(write).not.toHaveBeenCalled();
  });

  it('never overlaps writes, so values land in order', async () => {
    const landed: number[] = [];
    let releaseFirst: () => void = () => undefined;
    const write = jest.fn((value: number) => {
      if (value === 1) {
        return new Promise<void>((resolve) => {
          releaseFirst = () => {
            landed.push(1);
            resolve();
          };
        });
      }
      landed.push(value);
      return Promise.resolve();
    });
    const saver = createSaveCoalescer(write, 10);

    saver.schedule(1);
    void saver.flush();
    saver.schedule(2);
    const done = saver.flush();
    await Promise.resolve();
    releaseFirst();
    await done;

    expect(landed).toEqual([1, 2]);
  });

  it('a failing write is logged and later writes still happen', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const write = jest
      .fn<Promise<void>, [number]>()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValue(undefined);
    const saver = createSaveCoalescer(write, 10);

    saver.schedule(1);
    await saver.flush();
    saver.schedule(2);
    await saver.flush();

    expect(write).toHaveBeenLastCalledWith(2);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
