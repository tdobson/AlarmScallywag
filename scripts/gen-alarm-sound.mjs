#!/usr/bin/env node
/**
 * @fileoverview Generates the bundled sound ('classic'): a classic, insistent digital alarm.
 *
 * Two bursts of four short beeps per two second loop ("beep beep beep beep ... beep beep beep
 * beep ..."), like a bedside clock radio. Each beep is a soft square wave (odd harmonics only,
 * all below the Nyquist limit) with a short raised cosine fade in and out, and the loop starts and
 * ends in silence, so it repeats seamlessly with no clicks.
 *
 * Output: 16-bit mono PCM WAV at 22050 Hz, written to
 *   assets/sounds/classic-alarm.wav  (web, WebAudio)
 *   modules/<name>-native/android/src/main/res/raw/classic_alarm.wav  (the one native module,
 *   found by its folder name, so a rename of the app needs no change here)
 *     (Android, MediaPlayer)
 *
 * Deterministic: the same bytes every run. No dependencies. Run with `npm run gen:sound`.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 22050;
const LOOP_SECONDS = 2;
const BURSTS = [
  { startMs: 0, frequency: 1900 },
  { startMs: 1000, frequency: 1900 },
];
const BEEPS_PER_BURST = 4;
const BEEP_MS = 80;
const GAP_MS = 45;
const ATTACK_MS = 4;
const RELEASE_MS = 6;
/** Odd harmonics of a square wave, kept below 11025 Hz for a 1900 Hz tone. */
const HARMONICS = [1, 3, 5];
/** Peak level as a fraction of full scale (about -1.4 dBFS). */
const PEAK = 0.85;

const WEB_OUTPUT = 'assets/sounds/classic-alarm.wav';
const NATIVE_SOUND = 'android/src/main/res/raw/classic_alarm.wav';

const msToSamples = (ms) => Math.round((ms / 1000) * SAMPLE_RATE);

/** Raised cosine fade: 0 at the edges of the beep, 1 in the middle. */
function envelope(index, length, attack, release) {
  if (index < attack) {
    return 0.5 - 0.5 * Math.cos((Math.PI * index) / attack);
  }
  const fromEnd = length - 1 - index;
  if (fromEnd < release) {
    return 0.5 - 0.5 * Math.cos((Math.PI * fromEnd) / release);
  }
  return 1;
}

/** Soft square wave value at sample `index` (not normalised). */
function tone(index, frequency) {
  const phase = (2 * Math.PI * frequency * index) / SAMPLE_RATE;
  return HARMONICS.reduce((sum, n) => sum + Math.sin(n * phase) / n, 0);
}

function renderLoop() {
  const samples = new Float64Array(msToSamples(LOOP_SECONDS * 1000));
  const beepLength = msToSamples(BEEP_MS);
  const attack = msToSamples(ATTACK_MS);
  const release = msToSamples(RELEASE_MS);
  for (const burst of BURSTS) {
    for (let beep = 0; beep < BEEPS_PER_BURST; beep += 1) {
      const start = msToSamples(burst.startMs + beep * (BEEP_MS + GAP_MS));
      for (let i = 0; i < beepLength; i += 1) {
        samples[start + i] = tone(i, burst.frequency) * envelope(i, beepLength, attack, release);
      }
    }
  }
  return samples;
}

function toPcm16(samples) {
  const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0) || 1;
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((value, i) => {
    const scaled = Math.round((value / peak) * PEAK * 32767);
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, scaled)), i * 2);
  });
  return pcm;
}

function wavFile(pcm) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** The native module's folder (modules/<name>-native). Exactly one is expected. */
function nativeModuleDir(root) {
  const found = readdirSync(join(root, 'modules')).filter((name) => name.endsWith('-native'));
  if (found.length !== 1) {
    throw new Error(`expected one modules/*-native folder, found ${found.length}`);
  }
  return join('modules', found[0]);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUTS = [WEB_OUTPUT, join(nativeModuleDir(root), NATIVE_SOUND)];
const wav = wavFile(toPcm16(renderLoop()));
for (const output of OUTPUTS) {
  const path = join(root, output);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, wav);
  console.log(`wrote ${output} (${wav.length} bytes)`);
}
