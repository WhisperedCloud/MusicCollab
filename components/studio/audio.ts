import { AUDIO_URL } from "@/lib/api";
import { PEAKS_PER_SECOND, clipSpan, levelAt, type Track, type VolumePoint } from "@/components/studio/types";

// Audio work that does not need React: reading a file, drawing its shape, mixing a song and writing a WAV.

export const RATE = 44100;
// The clean-up service from ai-service/main.py. The browser calls it directly.
const CLEANUP_URL = AUDIO_URL;
// The server accepts a published song of up to 100 MB
export const PUBLISH_LIMIT = 100 * 1024 * 1024;

export type CleanUpTask = "vocal_removal" | "noise_cleaning" | "hum_removal" | "speed" | "pitch";

// Downloads an audio file and decodes it. An offline context can decode before the visitor has clicked anything.
// `token` is the login, which the server asks for before it sends a track of a song in progress.
export async function decode(url: string, token?: string | null): Promise<AudioBuffer> {
  const response = await fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  if (!response.ok) throw new Error("This audio could not be loaded.");
  return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await response.arrayBuffer());
}

// The loudest point of every slice of a recording, from 0 to 1. Forty numbers for each second.
export function peaksOf(buffer: AudioBuffer): number[] {
  const samples = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(buffer.sampleRate / PEAKS_PER_SECOND));
  const peaks: number[] = [];
  let loudest = 0;
  for (let from = 0; from < samples.length; from += size) {
    let peak = 0;
    const to = Math.min(samples.length, from + size);
    for (let i = from; i < to; i += 4) peak = Math.max(peak, Math.abs(samples[i]));
    peaks.push(peak);
    loudest = Math.max(loudest, peak);
  }
  return loudest > 0 ? peaks.map((peak) => Math.round((peak / loudest) * 100) / 100) : peaks;
}

// The loudest sample in a stretch of a recording, from 0 to 1
export function peakOf(buffer: AudioBuffer, start = 0, end = buffer.duration): number {
  const from = Math.max(0, Math.floor(start * buffer.sampleRate));
  const to = Math.min(buffer.length, Math.ceil(end * buffer.sampleRate));
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = from; i < to; i++) { const value = Math.abs(samples[i]); if (value > peak) peak = value; }
  }
  return peak;
}

// A stretch of a recording played backwards, as a new recording
export function reversed(buffer: AudioBuffer, start: number, end: number): AudioBuffer {
  const from = Math.max(0, Math.floor(start * buffer.sampleRate));
  const length = Math.max(1, Math.min(buffer.length, Math.ceil(end * buffer.sampleRate)) - from);
  const out = new AudioBuffer({ numberOfChannels: buffer.numberOfChannels, length, sampleRate: buffer.sampleRate });
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const source = buffer.getChannelData(channel);
    const target = out.getChannelData(channel);
    for (let i = 0; i < length; i++) target[i] = source[from + length - 1 - i];
  }
  return out;
}

const decibelsToGain = (db: number) => 10 ** (db / 20);

// A room's echo, made from fading noise: the reverb every track can send to
function roomImpulse(context: BaseAudioContext): AudioBuffer {
  const seconds = 2.4;
  const impulse = context.createBuffer(2, Math.ceil(seconds * context.sampleRate), context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    // The same room every time, so a mix sounds the same on every download
    let seed = 1234567 + channel * 7919;
    for (let i = 0; i < samples.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      samples[i] = (seed / 0x80000000 - 1) * (1 - i / samples.length) ** 3.2;
    }
  }
  return impulse;
}

// Where every track ends up: one mix with a shared reverb, a shared echo in time with the song, and a limiter
// so that several loud parts together do not distort.
export interface Bus { input: GainNode; reverb: AudioNode; delay: AudioNode; meter: AnalyserNode | null; setTempo: (beat: number) => void }

export function createBus(context: BaseAudioContext, beat: number, metered: boolean): Bus {
  const input = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.1;
  input.connect(limiter);
  let meter: AnalyserNode | null = null;
  if (metered) {
    meter = context.createAnalyser();
    meter.fftSize = 1024;
    limiter.connect(meter);
  }
  limiter.connect(context.destination);

  const reverb = context.createConvolver();
  reverb.buffer = roomImpulse(context);
  const reverbLevel = context.createGain();
  reverbLevel.gain.value = 0.5;
  reverb.connect(reverbLevel).connect(input);

  // The echo repeats every dotted eighth note and gets darker each time
  const delay = context.createDelay(3);
  const darker = context.createBiquadFilter();
  darker.type = "lowpass";
  darker.frequency.value = 3200;
  const again = context.createGain();
  again.gain.value = 0.36;
  delay.connect(darker).connect(again).connect(delay);
  delay.connect(input);
  const setTempo = (seconds: number) => { delay.delayTime.value = Math.min(2.9, Math.max(0.05, seconds * 0.75)); };
  setTempo(beat);

  return { input, reverb, delay, meter, setTempo };
}

// One track's path to the mix: fades, tone, compressor, drive, fader, pan, and its sends to the reverb and the echo
export interface Strip { input: AudioNode; fade: GainNode; shape: GainNode; meter: AnalyserNode | null; apply: (track: Track, audible: boolean, at?: number) => void; disconnect: () => void }

const driveCurve = (amount: number) => {
  const curve = new Float32Array(1024);
  const push = 1 + amount * 24;
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(push * ((i / (curve.length - 1)) * 2 - 1)) / Math.tanh(push);
  return curve;
};

export function createStrip(context: BaseAudioContext, bus: Bus, metered: boolean): Strip {
  // The volume line drawn along the clip comes first, then its fades
  const shape = context.createGain();
  const fade = context.createGain();
  shape.connect(fade);
  const low = context.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = 200;
  const mid = context.createBiquadFilter();
  mid.type = "peaking";
  mid.frequency.value = 1000;
  mid.Q.value = 0.9;
  const high = context.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = 5000;
  const squeeze = context.createDynamicsCompressor();
  squeeze.knee.value = 12;
  squeeze.attack.value = 0.01;
  squeeze.release.value = 0.2;
  const makeUp = context.createGain();
  const drive = context.createWaveShaper();
  drive.oversample = "2x";
  const driveLevel = context.createGain();
  const fader = context.createGain();
  const pan = context.createStereoPanner();
  const toReverb = context.createGain();
  const toDelay = context.createGain();

  fade.connect(low).connect(mid).connect(high).connect(squeeze).connect(makeUp).connect(drive).connect(driveLevel).connect(fader).connect(pan).connect(bus.input);
  pan.connect(toReverb).connect(bus.reverb);
  pan.connect(toDelay).connect(bus.delay);
  let meter: AnalyserNode | null = null;
  if (metered) {
    meter = context.createAnalyser();
    meter.fftSize = 1024;
    pan.connect(meter);
  }

  let driven = -1;
  const nodes = [shape, fade, low, mid, high, squeeze, makeUp, drive, driveLevel, fader, pan, toReverb, toDelay];

  return {
    input: shape,
    fade,
    shape,
    meter,
    // `at` is given while the song plays, so that a moved control changes the sound without a click
    apply(track, audible, at) {
      const set = (param: AudioParam, value: number) => { if (at === undefined) param.value = value; else param.setTargetAtTime(value, at, 0.02); };
      set(low.gain, track.eqLow);
      set(mid.gain, track.eqMid);
      set(high.gain, track.eqHigh);
      const threshold = -32 * track.compressor;
      const ratio = 1 + 7 * track.compressor;
      set(squeeze.threshold, threshold);
      set(squeeze.ratio, ratio);
      // Half of what the compressor takes away is given back, so a squeezed track does not seem quieter
      set(makeUp.gain, decibelsToGain(-threshold * (1 - 1 / ratio) * 0.5));
      if (driven !== track.distortion) {
        driven = track.distortion;
        drive.curve = track.distortion > 0 ? driveCurve(track.distortion) : null;
      }
      set(driveLevel.gain, 1 / (1 + track.distortion * 1.6));
      set(fader.gain, audible ? track.volume : 0);
      set(pan.pan, track.pan);
      set(toReverb.gain, track.reverb);
      set(toDelay.gain, track.delay * 0.8);
    },
    disconnect() { for (const node of nodes) node.disconnect(); meter?.disconnect(); },
  };
}

// Writes a clip's fade in and fade out onto its gain. `late` is how far into the clip playback starts.
export function scheduleFades(gain: AudioParam, when: number, late: number, length: number, fadeIn: number, fadeOut: number) {
  gain.cancelScheduledValues(0);
  const into = Math.min(fadeIn, length);
  const out = Math.min(fadeOut, length - into);
  // How loud the fades leave the clip at a moment inside it
  const level = (t: number) => Math.min(into > 0 ? Math.min(1, t / into) : 1, out > 0 ? Math.min(1, Math.max(0, (length - t) / out)) : 1);
  gain.setValueAtTime(level(late), when);
  if (late < into) gain.linearRampToValueAtTime(1, when + into - late);
  if (out > 0) {
    const start = Math.max(late, length - out);
    gain.setValueAtTime(level(start), when + start - late);
    gain.linearRampToValueAtTime(0, when + length - late);
  }
}

// Writes a clip's volume line onto a gain. `from` is the second of the audio file where playback starts and `to` where it ends.
export function scheduleVolume(gain: AudioParam, when: number, from: number, to: number, points: VolumePoint[] | null) {
  gain.cancelScheduledValues(0);
  gain.setValueAtTime(levelAt(points, from), when);
  for (const [second, level] of points ?? []) {
    if (second > from && second < to) gain.linearRampToValueAtTime(level, when + second - from);
  }
  if (points?.length) gain.linearRampToValueAtTime(levelAt(points, to), when + to - from);
}

// Which tracks are heard: not the muted ones, and only the soloed ones when any is soloed
export const audibleIn = (tracks: Track[], solo: ReadonlySet<string>) => {
  const anySolo = tracks.some((track) => solo.has(track.id));
  return (track: Track) => !track.isMuted && (!anySolo || solo.has(track.id));
};

// Plays every track into one stereo recording, each at its place and with everything the mixer does to it
export async function renderMix(tracks: Track[], bufferOf: (url: string) => AudioBuffer | undefined, beat: number, solo: ReadonlySet<string> = new Set()): Promise<AudioBuffer> {
  const audible = audibleIn(tracks, solo);
  const clips = tracks.filter(audible).flatMap((track) => {
    const buffer = bufferOf(track.url);
    return buffer ? [{ track, buffer, span: clipSpan(track, buffer.duration) }] : [];
  }).filter(({ span }) => span.length > 0);
  const length = clips.reduce((max, { track, span }) => Math.max(max, track.offset + span.length), 0);
  if (!length) throw new Error("There is nothing to mix yet. Add a track first, or unmute one.");

  // A reverb or an echo rings on after the last note
  const tail = clips.some(({ track }) => track.reverb > 0 || track.delay > 0) ? 3 : 0;
  const context = new OfflineAudioContext(2, Math.ceil((length + tail) * RATE), RATE);
  const bus = createBus(context, beat, false);
  for (const { track, buffer, span } of clips) {
    const strip = createStrip(context, bus, false);
    strip.apply(track, true);
    scheduleFades(strip.fade.gain, track.offset, 0, span.length, track.fadeIn, track.fadeOut);
    scheduleVolume(strip.shape.gain, track.offset, span.start, span.end, track.envelope);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(strip.input);
    source.start(track.offset, span.start, span.length);
  }
  return context.startRendering();
}

// Writes a recording as a 16-bit WAV file
export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const dataSize = buffer.length * channels.length * 2;
  const view = new DataView(new ArrayBuffer(44 + dataSize));
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };

  text(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, dataSize, true);

  let at = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (const channel of channels) {
      const sample = Math.max(-1, Math.min(1, channel[i]));
      view.setInt16(at, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      at += 2;
    }
  }
  return new Blob([view], { type: "audio/wav" });
}

// Sends a recording to the clean-up service and returns the cleaned audio
export async function cleanUp(buffer: AudioBuffer, task: CleanUpTask, amount = 0): Promise<Blob> {
  const form = new FormData();
  form.append("file", new File([encodeWav(buffer)], "input.wav", { type: "audio/wav" }));
  form.append("task", task);
  form.append("amount", String(amount));

  let response: Response;
  try {
    response = await fetch(`${CLEANUP_URL}/api/ai/process`, { method: "POST", body: form });
  } catch {
    throw new Error("The audio service is not running. Try again later.");
  }
  const failed = new Error("The audio service could not process this track.");
  const data: unknown = await response.json().catch(() => null);
  // The service explains what was wrong with the audio, for example that vocals cannot be taken out of a mono recording
  if (!response.ok) throw typeof data === "object" && data !== null && "detail" in data && typeof data.detail === "string" ? new Error(data.detail) : failed;
  const url = typeof data === "object" && data !== null && "processedUrl" in data ? data.processedUrl : null;
  if (typeof url !== "string") throw failed;

  // The service names its own address in the answer. Only the path is used, so it also works behind another address.
  const path = (() => { try { return new URL(url, CLEANUP_URL).pathname; } catch { return ""; } })();
  if (!path) throw failed;
  const result = await fetch(`${CLEANUP_URL}${path}`).catch(() => null);
  const audio = result?.ok ? await result.blob() : null;
  // When the service has no file it answers with a short error message, not audio
  if (!audio || audio.size < 1000) throw failed;
  return audio;
}
