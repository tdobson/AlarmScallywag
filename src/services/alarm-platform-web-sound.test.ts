/**
 * @fileoverview The WebAudio alarm sound against a fake AudioContext: one looping source through a
 * gain node, pause and volume through the gain, and failure reporting.
 */
import { type AudioDeps, createWebAudioSound } from './alarm-platform-web-sound';

/** Lets pending promise callbacks run. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function fakeAudio() {
  const sources: Array<{
    buffer: unknown;
    loop: boolean;
    connect: jest.Mock;
    start: jest.Mock;
    stop: jest.Mock;
  }> = [];
  const gainParam = { value: 0, setTargetAtTime: jest.fn() };
  const gain = { gain: gainParam, connect: jest.fn() };
  const decoded = { duration: 2 };
  const context = {
    state: 'suspended' as AudioContextState,
    currentTime: 1.5,
    destination: {},
    createGain: jest.fn(() => gain),
    createBufferSource: jest.fn(() => {
      const source = {
        buffer: null,
        loop: false,
        connect: jest.fn(),
        start: jest.fn(),
        stop: jest.fn(),
      };
      sources.push(source);
      return source;
    }),
    decodeAudioData: jest.fn(async () => decoded),
    resume: jest.fn(async () => {
      context.state = 'running';
    }),
  };
  const deps: AudioDeps = {
    createContext: jest.fn(() => context as unknown as AudioContext),
    fetchArrayBuffer: jest.fn(async () => new ArrayBuffer(8)),
  };
  /** The last gain target that was asked for. */
  const target = () => gainParam.setTargetAtTime.mock.calls.at(-1)?.[0];
  return { context, deps, sources, gain, decoded, target };
}

describe('createWebAudioSound', () => {
  it('loops the decoded sound through the gain node at the ring volume', async () => {
    const audio = fakeAudio();
    const sound = createWebAudioSound('/assets/alarm-scallywag.wav', audio.deps);

    sound.start(0.7);
    await flush();

    expect(audio.deps.fetchArrayBuffer).toHaveBeenCalledWith('/assets/alarm-scallywag.wav');
    expect(audio.sources).toHaveLength(1);
    expect(audio.sources[0]).toMatchObject({ buffer: audio.decoded, loop: true });
    expect(audio.sources[0]?.connect).toHaveBeenCalledWith(audio.gain);
    expect(audio.sources[0]?.start).toHaveBeenCalled();
    expect(audio.target()).toBe(0.7);
    expect(audio.context.resume).toHaveBeenCalled();
  });

  it('pauses and changes volume through the gain, keeping one loop', async () => {
    const audio = fakeAudio();
    const sound = createWebAudioSound('/a.wav', audio.deps);
    sound.start(1);
    await flush();

    sound.update(false, 0.5);
    expect(audio.target()).toBe(0);
    sound.update(true, 0.5);
    expect(audio.target()).toBe(0.5);
    sound.start(0.9);
    await flush();

    expect(audio.target()).toBe(0.9);
    expect(audio.sources).toHaveLength(1);
  });

  it('clamps the volume to 0..1', async () => {
    const audio = fakeAudio();
    const sound = createWebAudioSound('/a.wav', audio.deps);

    sound.start(3);
    expect(audio.target()).toBe(1);
    sound.update(true, -1);
    expect(audio.target()).toBe(0);
  });

  it('stops the loop after a short fade and starts a fresh one next time', async () => {
    const audio = fakeAudio();
    const sound = createWebAudioSound('/a.wav', audio.deps);
    sound.start(1);
    await flush();

    sound.stop();
    expect(audio.target()).toBe(0);
    expect(audio.sources[0]?.stop).toHaveBeenCalledWith(expect.any(Number));
    sound.start(1);
    await flush();

    expect(audio.sources).toHaveLength(2);
    expect(audio.deps.fetchArrayBuffer).toHaveBeenCalledTimes(1);
  });

  it('unlock resumes the context and preloads the sound', async () => {
    const audio = fakeAudio();
    const sound = createWebAudioSound('/a.wav', audio.deps);
    expect(sound.unlocked).toBe(false);

    sound.unlock();
    await flush();

    expect(sound.unlocked).toBe(true);
    expect(audio.context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(audio.sources).toHaveLength(0);
  });

  it('reports a sound that cannot be loaded, once', async () => {
    const audio = fakeAudio();
    jest.mocked(audio.deps.fetchArrayBuffer).mockRejectedValue(new Error('404'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const sound = createWebAudioSound('/missing.wav', audio.deps);
    const onFailure = jest.fn();
    sound.onFailure(onFailure);

    sound.start(1);
    await flush();
    sound.start(1);
    await flush();

    expect(sound.failed).toBe(true);
    expect(onFailure).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('fails cleanly without WebAudio or without a URL', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const noAudio = fakeAudio();
    jest.mocked(noAudio.deps.createContext).mockReturnValue(null);
    const withoutContext = createWebAudioSound('/a.wav', noAudio.deps);
    withoutContext.start(1);
    expect(withoutContext.failed).toBe(true);

    const withoutUrl = createWebAudioSound(null, fakeAudio().deps);
    withoutUrl.start(1);
    await flush();
    expect(withoutUrl.failed).toBe(true);
    warn.mockRestore();
  });
});
