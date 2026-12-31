"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBus, createStrip, type Bus, type Strip } from "@/components/studio/audio";
import { TunerDialog } from "@/components/studio/TunerDialog";
import { FLAT, decibels, type Track } from "@/components/studio/types";

const RATE = 44100;
const BEAT = 0.6;
// Eight plucked notes, two bars long
const PHRASE = [196, 247, 294, 392, 330, 294, 247, 220];

// A short guitar-like phrase, made in the browser from decaying strings. It is not a recording.
function phraseSamples(): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(PHRASE.length * BEAT * RATE));
  PHRASE.forEach((pitch, note) => {
    const from = Math.round(note * BEAT * RATE);
    for (let i = 0; from + i < samples.length && i < RATE * 1.6; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / 0.004);
      let value = 0;
      for (let harmonic = 1; harmonic <= 6; harmonic++) value += (Math.sin(2 * Math.PI * pitch * harmonic * t) / harmonic) * Math.exp(-t * (2.2 + harmonic * 1.4));
      samples[from + i] += value * attack * 0.34;
    }
  });
  return samples;
}

function phrase(): AudioBuffer {
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: Math.round(PHRASE.length * BEAT * RATE), sampleRate: RATE });
  buffer.copyToChannel(phraseSamples(), 0);
  return buffer;
}

// The phrase's shape for the picture: the loudest point of each of 240 slices
const PEAKS = (() => {
  const samples = phraseSamples();
  const size = Math.floor(samples.length / 240);
  const peaks = Array.from({ length: 240 }, (_, slice) => { let peak = 0; for (let i = slice * size; i < (slice + 1) * size; i += 8) peak = Math.max(peak, Math.abs(samples[i])); return peak; });
  const loudest = Math.max(...peaks);
  return peaks.map((peak) => Math.round((peak / loudest) * 100) / 100);
})();

type Sound = Pick<Track, "volume" | "pan" | "eqLow" | "eqHigh" | "distortion" | "reverb" | "delay">;
const START: Sound = { volume: 0.8, pan: 0, eqLow: 0, eqHigh: 0, distortion: 0, reverb: 0.25, delay: 0 };
const asTrack = (sound: Sound): Track => ({ id: "try", name: "Guitar", url: "", offset: 0, duration: null, trimStart: 0, trimEnd: null, color: "", projectId: "", isMuted: false, lane: null, envelope: null, ...FLAT, ...sound });

const CONTROLS: { key: keyof Sound; label: string; min: number; max: number; step: number; text: (value: number) => string }[] = [
  { key: "volume", label: "Volume", min: 0, max: 1.5, step: 0.01, text: decibels },
  { key: "pan", label: "Pan", min: -1, max: 1, step: 0.02, text: (v) => (Math.abs(v) < 0.005 ? "Centre" : `${v < 0 ? "Left" : "Right"} ${Math.round(Math.abs(v) * 100)}`) },
  { key: "eqLow", label: "Low", min: -12, max: 12, step: 0.5, text: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)} dB` },
  { key: "eqHigh", label: "High", min: -12, max: 12, step: 0.5, text: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)} dB` },
  { key: "distortion", label: "Drive", min: 0, max: 1, step: 0.01, text: (v) => `${Math.round(v * 100)}%` },
  { key: "reverb", label: "Reverb", min: 0, max: 1, step: 0.01, text: (v) => `${Math.round(v * 100)}%` },
  { key: "delay", label: "Echo", min: 0, max: 1, step: 0.01, text: (v) => `${Math.round(v * 100)}%` },
];

// One channel of the studio's mixer, working on this page. It is the same audio code the studio uses.
export function TryMixer() {
  const [sound, setSound] = useState(START);
  const [playing, setPlaying] = useState(false);
  const [tuner, setTuner] = useState(false);
  const audio = useRef<{ context: AudioContext; bus: Bus; strip: Strip; source: AudioBufferSourceNode | null } | null>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const peaks = PEAKS;

  const shape = useMemo(() => {
    let bottom = "";
    for (let i = peaks.length - 1; i >= 0; i--) bottom += `L${i} ${(20 + Math.max(0.4, peaks[i] * 19)).toFixed(1)}`;
    return `${peaks.map((peak, i) => `${i ? "L" : "M"}${i} ${(20 - Math.max(0.4, peak * 19)).toFixed(1)}`).join("")}${bottom}Z`;
  }, [peaks]);

  const stop = () => {
    const now = audio.current;
    if (now?.source) { try { now.source.stop(); } catch { /* it had already ended */ } now.source.disconnect(); now.source = null; }
    setPlaying(false);
  };

  const play = async () => {
    if (playing) return stop();
    if (!audio.current) {
      const context = new AudioContext();
      const bus = createBus(context, BEAT, true);
      audio.current = { context, bus, strip: createStrip(context, bus, false), source: null };
    }
    const now = audio.current;
    if (now.context.state === "suspended") await now.context.resume();
    now.strip.apply(asTrack(sound), true);
    const source = now.context.createBufferSource();
    source.buffer = phrase();
    source.loop = true;
    source.connect(now.strip.input);
    source.start();
    now.source = source;
    setPlaying(true);
  };

  const change = (key: keyof Sound, value: number) => {
    const next = { ...sound, [key]: value };
    setSound(next);
    const now = audio.current;
    if (now) now.strip.apply(asTrack(next), true, now.context.currentTime);
  };

  // The level meter follows the sound while it plays
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let shown = 0;
    const scratch = new Float32Array(1024);
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const node = audio.current?.bus.meter;
      if (!node || !meter.current) return;
      node.getFloatTimeDomainData(scratch);
      let peak = 0;
      for (let i = 0; i < scratch.length; i++) peak = Math.max(peak, Math.abs(scratch[i]));
      shown = Math.max(peak, shown * 0.9);
      meter.current.style.transform = `scaleX(${(shown > 0.004 ? Math.min(1, 1 + (20 * Math.log10(shown)) / 48) : 0).toFixed(3)})`;
    };
    frame = requestAnimationFrame(draw);
    const bar = meter.current;
    return () => { cancelAnimationFrame(frame); if (bar) bar.style.transform = "scaleX(0)"; };
  }, [playing]);

  // Leaving the page stops the sound
  useEffect(() => () => {
    const now = audio.current;
    try { now?.source?.stop(); } catch { /* it had already ended */ }
    void now?.context.close();
    audio.current = null;
  }, []);

  const changed = (Object.keys(START) as (keyof Sound)[]).some((key) => sound[key] !== START[key]);

  return (
    <div className="sheet">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-8 py-4 border-b border-ink">
        <p className="mono text-muted">Track 01 · Guitar · made in your browser, not a recording</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" aria-pressed={playing} onClick={play}>{playing ? "Stop" : "Play the phrase"}</button>
          <button type="button" className="btn btn-quiet" disabled={!changed} onClick={() => { setSound(START); const now = audio.current; if (now) now.strip.apply(asTrack(START), true, now.context.currentTime); }}>Reset</button>
        </div>
      </div>
      <div className="px-5 md:px-8 py-5 border-b border-rule">
        <svg aria-hidden viewBox={`0 0 ${Math.max(1, peaks.length - 1)} 40`} preserveAspectRatio="none" className="block w-full h-16 text-ink"><path d={shape} fill="currentColor" /></svg>
        <span aria-hidden className="block h-[3px] bg-rule overflow-hidden mt-4"><span ref={meter} className="block h-full origin-left bg-ink" style={{ transform: "scaleX(0)" }} /></span>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5 px-5 md:px-8 py-6">
        {CONTROLS.map(({ key, label, min, max, step, text }) => (
          <div key={key}>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`try-${key}`} className="font-medium">{label}</label>
              <span className="mono num text-muted">{text(sound[key])}</span>
            </div>
            <input id={`try-${key}`} type="range" className="w-full max-md:h-10" min={min} max={max} step={step} value={sound[key]} aria-valuetext={text(sound[key])}
              style={{ "--fill": `${((sound[key] - min) / (max - min)) * 100}%` } as React.CSSProperties}
              onChange={(event) => change(key, Number(event.target.value))} />
          </div>
        ))}
        <div className="flex items-end">
          <button type="button" className="btn btn-quiet w-full" onClick={() => { stop(); setTuner(true); }}>Try the tuner</button>
        </div>
      </div>
      <TunerDialog open={tuner} onClose={() => setTuner(false)} />
    </div>
  );
}
