import { RATE } from "@/components/studio/audio";

// The studio's built-in instruments. Each one is made of oscillators and noise, so nothing has to be downloaded,
// and the same code plays a key live and renders a finished take.

export type InstrumentId = "piano" | "organ" | "bass" | "pad" | "drums";
export const INSTRUMENTS: { id: InstrumentId; name: string; about: string }[] = [
  { id: "piano", name: "Electric piano", about: "A soft, bell-like piano. Notes fade while you hold them." },
  { id: "organ", name: "Organ", about: "A steady tone that lasts as long as the key is down." },
  { id: "bass", name: "Bass", about: "A round, low synth bass. Best in the two lowest octaves." },
  { id: "pad", name: "Strings pad", about: "Slow, wide chords that swell in and fade out." },
  { id: "drums", name: "Drum kit", about: "Every key is a drum. The same drums repeat in each octave." },
];

// The drum on each of the twelve keys of an octave, from C upwards
export const DRUMS = ["Kick", "Rim", "Snare", "Clap", "Snare 2", "Low tom", "Closed hat", "Mid tom", "Pedal hat", "High tom", "Open hat", "Crash"];
export const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
// The name of a key: C4 is middle C, key 60
export const noteName = (midi: number) => `${NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;

// One played note of a take, in seconds from where the take began
export interface TakeNote { midi: number; velocity: number; start: number; end: number }
// A sounding note. stop() lets it ring out from that moment.
export interface Voice { stop: (when: number) => void }

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(context: BaseAudioContext) {
  let buffer = noises.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    // The same noise every time, so a take sounds the same whenever it is rendered
    let seed = 22222;
    for (let i = 0; i < samples.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; samples[i] = seed / 0x80000000 - 1; }
    noises.set(context, buffer);
  }
  return buffer;
}

type Source = OscillatorNode | AudioBufferSourceNode;
const stopAt = (source: Source, when: number) => { try { source.stop(when); } catch { /* it had already been stopped */ } };

// A held note: it comes in over `attack`, settles to `sustain` of its level over `decay`, and rings out over `release`
function held(context: BaseAudioContext, out: AudioNode, when: number, level: number, shape: { attack: number; decay: number; sustain: number; release: number }, build: (into: AudioNode) => Source[]): Voice {
  const amp = context.createGain();
  amp.gain.setValueAtTime(0, when);
  amp.gain.linearRampToValueAtTime(level, when + shape.attack);
  amp.gain.setTargetAtTime(level * shape.sustain, when + shape.attack, shape.decay / 3);
  amp.connect(out);
  const sources = build(amp);
  for (const source of sources) source.start(when);
  // A key that is never let go still ends
  for (const source of sources) stopAt(source, when + 60);
  return {
    stop(at) {
      const from = Math.max(at, when + shape.attack);
      amp.gain.cancelScheduledValues(from);
      amp.gain.setTargetAtTime(0, from, shape.release / 4);
      for (const source of sources) stopAt(source, from + shape.release * 1.5);
    },
  };
}

function oscillator(context: BaseAudioContext, into: AudioNode, type: OscillatorType, frequency: number, level = 1, cents = 0) {
  const tone = context.createOscillator();
  tone.type = type;
  tone.frequency.value = frequency;
  tone.detune.value = cents;
  if (level === 1) tone.connect(into);
  else { const gain = context.createGain(); gain.gain.value = level; tone.connect(gain).connect(into); }
  return tone;
}

function lowpass(context: BaseAudioContext, into: AudioNode, frequency: number, q = 0.7) {
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = Math.min(frequency, context.sampleRate / 2.2);
  filter.Q.value = q;
  filter.connect(into);
  return filter;
}

// One hit of a drum: a burst that ends by itself
function hit(context: BaseAudioContext, out: AudioNode, when: number, level: number, length: number, build: (into: GainNode) => Source[]): Voice {
  const amp = context.createGain();
  amp.gain.setValueAtTime(level, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + length);
  amp.connect(out);
  for (const source of build(amp)) { source.start(when); stopAt(source, when + length + 0.05); }
  return { stop() { /* a drum rings out by itself */ } };
}

function noiseThrough(context: BaseAudioContext, into: AudioNode, type: BiquadFilterType, frequency: number, q = 0.8) {
  const source = context.createBufferSource();
  source.buffer = noise(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter).connect(into);
  return source;
}

function sweep(context: BaseAudioContext, into: AudioNode, when: number, from: number, to: number, seconds: number, type: OscillatorType = "sine") {
  const tone = context.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(from, when);
  tone.frequency.exponentialRampToValueAtTime(to, when + seconds);
  tone.connect(into);
  return tone;
}

function drum(context: BaseAudioContext, out: AudioNode, key: number, level: number, when: number): Voice {
  switch (DRUMS[key]) {
    case "Kick": return hit(context, out, when, level * 1.5, 0.4, (into) => [sweep(context, into, when, 150, 42, 0.13)]);
    case "Rim": return hit(context, out, when, level * 0.7, 0.05, (into) => [oscillator(context, into, "triangle", 820), noiseThrough(context, into, "bandpass", 2400, 2)]);
    case "Snare": return hit(context, out, when, level, 0.2, (into) => [noiseThrough(context, into, "highpass", 1400), sweep(context, into, when, 230, 170, 0.08, "triangle")]);
    case "Snare 2": return hit(context, out, when, level, 0.28, (into) => [noiseThrough(context, into, "highpass", 900), sweep(context, into, when, 200, 150, 0.1, "triangle")]);
    case "Clap": {
      // A clap is three quick bursts
      for (const late of [0, 0.012]) hit(context, out, when + late, level * 0.6, 0.02, (into) => [noiseThrough(context, into, "bandpass", 1300, 1.2)]);
      return hit(context, out, when + 0.024, level * 0.9, 0.22, (into) => [noiseThrough(context, into, "bandpass", 1300, 1.2)]);
    }
    case "Low tom": return hit(context, out, when, level * 1.2, 0.34, (into) => [sweep(context, into, when, 150, 80, 0.2)]);
    case "Mid tom": return hit(context, out, when, level * 1.2, 0.3, (into) => [sweep(context, into, when, 210, 115, 0.18)]);
    case "High tom": return hit(context, out, when, level * 1.2, 0.26, (into) => [sweep(context, into, when, 290, 160, 0.16)]);
    case "Open hat": return hit(context, out, when, level * 0.5, 0.36, (into) => [noiseThrough(context, into, "highpass", 7000)]);
    case "Crash": return hit(context, out, when, level * 0.5, 1.4, (into) => [noiseThrough(context, into, "highpass", 4800)]);
    case "Pedal hat": return hit(context, out, when, level * 0.4, 0.03, (into) => [noiseThrough(context, into, "highpass", 6000)]);
    default: return hit(context, out, when, level * 0.5, 0.06, (into) => [noiseThrough(context, into, "highpass", 7500)]);
  }
}

// Starts one note of an instrument at `when`, in the context's own time. Velocity runs from 0 to 1.
export function play(context: BaseAudioContext, out: AudioNode, instrument: InstrumentId, midi: number, velocity: number, when: number): Voice {
  const f = hz(midi);
  const level = 0.22 * (0.35 + 0.65 * velocity);
  if (instrument === "drums") return drum(context, out, ((midi % 12) + 12) % 12, level * 2.4, when);
  if (instrument === "organ") {
    return held(context, out, when, level * 0.7, { attack: 0.012, decay: 0.2, sustain: 0.92, release: 0.08 }, (into) =>
      [[1, 1], [2, 0.5], [3, 0.3], [4, 0.14], [0.5, 0.35]].map(([times, part]) => oscillator(context, into, "sine", f * times, part)));
  }
  if (instrument === "bass") {
    return held(context, out, when, level * 1.5, { attack: 0.006, decay: 0.5, sustain: 0.6, release: 0.1 }, (into) => {
      const filter = lowpass(context, into, f * 5, 2.5);
      filter.frequency.setValueAtTime(Math.min(f * 9, 6000), when);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, f * 2.5), when + 0.25);
      return [oscillator(context, filter, "sawtooth", f, 0.7), oscillator(context, filter, "square", f / 2, 0.35)];
    });
  }
  if (instrument === "pad") {
    return held(context, out, when, level * 0.6, { attack: 0.35, decay: 1.2, sustain: 0.85, release: 0.9 }, (into) => {
      const filter = lowpass(context, into, Math.min(f * 3, 2600));
      return [oscillator(context, filter, "sawtooth", f, 0.5, -9), oscillator(context, filter, "sawtooth", f, 0.5, 9), oscillator(context, filter, "triangle", f * 2, 0.18)];
    });
  }
  // The electric piano: a pure note, a bell an octave and a fifth above that dies quickly, and a slow fade.
  // Low notes ring longer than high ones.
  const ring = Math.min(4.5, Math.max(1.2, 3.4 - (midi - 48) * 0.05));
  return held(context, out, when, level * 1.3, { attack: 0.004, decay: ring, sustain: 0, release: 0.18 }, (into) => {
    const bell = context.createGain();
    bell.gain.setValueAtTime(0.35 * (0.4 + 0.6 * velocity), when);
    bell.gain.exponentialRampToValueAtTime(0.001, when + 0.5);
    bell.connect(into);
    return [oscillator(context, into, "sine", f), oscillator(context, into, "triangle", f, 0.25, 5), oscillator(context, bell, "sine", f * 3), oscillator(context, into, "sine", f * 2, 0.12)];
  });
}

// How long the last note of each instrument rings on after its key is let go
const TAIL: Record<InstrumentId, number> = { piano: 1, organ: 0.5, bass: 0.6, pad: 3, drums: 1.6 };

// Plays a finished take into one stereo recording
export async function renderTake(instrument: InstrumentId, notes: TakeNote[]): Promise<AudioBuffer> {
  const end = notes.reduce((max, note) => Math.max(max, note.end), 0);
  const context = new OfflineAudioContext(2, Math.ceil((end + TAIL[instrument]) * RATE), RATE);
  for (const note of notes) play(context, context.destination, instrument, note.midi, note.velocity, note.start).stop(note.end);
  return context.startRendering();
}

// Moves the start of every note to the nearest line of a grid. A note keeps its length.
export const quantised = (notes: TakeNote[], step: number, takeStart: number): TakeNote[] =>
  step <= 0 ? notes : notes.map((note) => {
    const start = Math.max(0, Math.round((takeStart + note.start) / step) * step - takeStart);
    return { ...note, start, end: start + (note.end - note.start) };
  });
