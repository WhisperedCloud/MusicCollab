"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SERVER_URL, getToken } from "@/lib/api";
import { audibleIn, createBus, createStrip, decode, peaksOf, scheduleFades, scheduleVolume, type Bus, type Strip } from "@/components/studio/audio";
import { clipSpan, laneOf, songLength, type AudioMap, type Grid, type Loop, type Track } from "@/components/studio/types";

const TIMING = ["url", "offset", "trimStart", "trimEnd", "fadeIn", "fadeOut", "envelope"] as const;

// The loudest point an analyser hears right now, from 0 to 1
function peakAt(meter: AnalyserNode | null | undefined, scratch: Float32Array<ArrayBuffer>) {
  if (!meter) return 0;
  meter.getFloatTimeDomainData(scratch);
  let peak = 0;
  for (let i = 0; i < scratch.length; i++) { const value = Math.abs(scratch[i]); if (value > peak) peak = value; }
  return peak;
}

// Plays the song. It keeps the playhead's time, sends every clip through its channel of the mixer,
// loops, clicks the beat, and tells listeners when the time or the state changes.
export class Engine {
  private context: AudioContext | null = null;
  private bus: Bus | null = null;
  private strips = new Map<string, Strip>();
  private sources = new Map<string, AudioBufferSourceNode>();
  private buffers = new Map<string, AudioBuffer>();
  private tracks: Track[] = [];
  private solo: ReadonlySet<string> = new Set();
  private grid: Grid = { beat: 0.5, beatsPerBar: 4, bar: 2 };
  private loop: Loop | null = null;
  private click = false;
  // The next beat the metronome has not sounded yet, in seconds of the song
  private nextClick = 0;
  private scratch = new Float32Array(1024);
  // The context's time at the moment the song was at 0:00
  private origin = 0;
  private frame = 0;
  private time = 0;
  private playing = false;
  // While recording, the clock runs on after the last clip ends
  private pastEnd = false;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  getTime = () => this.time;
  getPlaying = () => this.playing;
  getBuffer = (url: string) => this.buffers.get(url);
  getSolo = () => this.solo;
  getLoop = () => this.loop;
  getClick = () => this.click;
  getBeat = () => this.grid.beat;
  length = () => songLength(this.tracks, (url) => this.buffers.get(url)?.duration);
  // How late the listener hears what the engine plays, in seconds
  latency = () => (this.context ? (this.context.outputLatency || 0) + (this.context.baseLatency || 0) : 0);

  // The song's time at this very moment. getTime() is only as fresh as the last drawn frame.
  now = () => (this.playing && this.context ? this.context.currentTime - this.origin : this.time);

  // How loud a track's line, or the whole mix when no track is named, is at this moment
  level = (trackId?: string) => {
    if (!this.playing) return 0;
    if (!trackId) return peakAt(this.bus?.meter, this.scratch);
    const named = this.tracks.find((track) => track.id === trackId);
    if (!named) return 0;
    let peak = 0;
    for (const track of this.tracks) if (laneOf(track) === laneOf(named)) peak = Math.max(peak, peakAt(this.strips.get(track.id)?.meter, this.scratch));
    return peak;
  };

  private tell() { this.listeners.forEach((listener) => listener()); }

  private wake() {
    if (!this.context) {
      this.context = new AudioContext();
      this.bus = createBus(this.context, this.grid.beat, true);
    }
    return this.context;
  }

  // The channel a track plays through. It lives as long as the track does, so its meter and settings carry on.
  private stripOf(track: Track) {
    const { context, bus } = this;
    if (!context || !bus) return null;
    let strip = this.strips.get(track.id);
    if (!strip) {
      strip = createStrip(context, bus, true);
      this.strips.set(track.id, strip);
    }
    return strip;
  }

  private applyAll(smooth: boolean) {
    if (!this.context) return;
    const audible = audibleIn(this.tracks, this.solo);
    for (const track of this.tracks) this.stripOf(track)?.apply(track, audible(track), smooth ? this.context.currentTime : undefined);
  }

  setBuffer(url: string, buffer: AudioBuffer) {
    this.buffers.set(url, buffer);
    if (this.playing) this.schedule();
  }

  setTracks(tracks: Track[]) {
    const before = this.tracks;
    this.tracks = tracks;
    for (const [id, strip] of this.strips) {
      if (tracks.some((track) => track.id === id)) continue;
      strip.disconnect();
      this.strips.delete(id);
    }
    if (!this.context) return;
    const sameTiming = before.length === tracks.length && tracks.every((track) => {
      const old = before.find((t) => t.id === track.id);
      return old && TIMING.every((key) => old[key] === track[key]);
    });
    if (this.playing && !sameTiming) return this.schedule();
    this.applyAll(this.playing);
  }

  setSolo(solo: ReadonlySet<string>) {
    this.solo = solo;
    this.applyAll(this.playing);
    this.tell();
  }

  setGrid(grid: Grid) {
    this.grid = grid;
    this.bus?.setTempo(grid.beat);
    this.nextClick = Math.ceil(this.time / grid.beat - 1e-6) * grid.beat;
  }

  setLoop(loop: Loop | null) {
    this.loop = loop && loop.end - loop.start >= 0.2 ? loop : null;
    this.tell();
  }

  setClick(on: boolean) {
    this.click = on;
    this.nextClick = Math.ceil(this.time / this.grid.beat - 1e-6) * this.grid.beat;
    this.tell();
  }

  // One short tick. The first beat of a bar is higher. The click is never part of the mix.
  private tick(when: number, accent: boolean) {
    const context = this.context;
    if (!context) return;
    const tone = context.createOscillator();
    const level = context.createGain();
    tone.frequency.value = accent ? 1600 : 1000;
    level.gain.setValueAtTime(0.0001, when);
    level.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
    level.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    tone.connect(level).connect(context.destination);
    tone.start(when);
    tone.stop(when + 0.06);
  }

  // Clicks one bar before a recording starts. Resolves when the bar is over.
  countIn = async () => {
    const context = this.wake();
    if (context.state === "suspended") await context.resume();
    const start = context.currentTime + 0.08;
    for (let i = 0; i < this.grid.beatsPerBar; i++) this.tick(start + i * this.grid.beat, i === 0);
    await new Promise((done) => setTimeout(done, (0.08 + this.grid.bar) * 1000));
  };

  play = async (pastEnd = false) => {
    if (!pastEnd && !this.length()) return;
    const context = this.wake();
    if (context.state === "suspended") await context.resume();
    if (!pastEnd && this.time >= this.length() - 0.05) this.time = this.loop?.start ?? 0;
    this.pastEnd = pastEnd;
    this.playing = true;
    this.schedule();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.step);
    this.tell();
  };

  pause = () => {
    cancelAnimationFrame(this.frame);
    this.silence();
    this.playing = false;
    this.pastEnd = false;
    this.tell();
  };

  toggle = () => { if (this.playing) this.pause(); else void this.play(); };

  seek = (time: number) => {
    this.time = Math.max(0, time);
    this.nextClick = Math.ceil(this.time / this.grid.beat - 1e-6) * this.grid.beat;
    if (this.playing) this.schedule();
    this.tell();
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.silence();
    this.playing = false;
    this.strips.clear();
    void this.context?.close();
    this.context = null;
    this.bus = null;
  }

  private silence() {
    for (const source of this.sources.values()) {
      try { source.stop(); } catch { /* it had already ended */ }
      source.disconnect();
    }
    this.sources.clear();
  }

  // Starts every clip that has not finished yet, from the playhead's time
  private schedule() {
    const { context } = this;
    if (!context) return;
    this.silence();
    this.origin = context.currentTime - this.time;
    this.nextClick = Math.ceil(this.time / this.grid.beat - 1e-6) * this.grid.beat;
    const audible = audibleIn(this.tracks, this.solo);
    for (const track of this.tracks) {
      const strip = this.stripOf(track);
      if (!strip) continue;
      strip.apply(track, audible(track));
      const buffer = this.buffers.get(track.url);
      if (!buffer) continue;
      const span = clipSpan(track, buffer.duration);
      const late = Math.max(0, this.time - track.offset);
      if (span.length - late <= 0) continue;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(strip.input);
      const when = this.origin + track.offset + late;
      scheduleFades(strip.fade.gain, when, late, span.length, track.fadeIn, track.fadeOut);
      scheduleVolume(strip.shape.gain, when, span.start + late, span.end, track.envelope);
      source.start(when, span.start + late, span.length - late);
      this.sources.set(track.id, source);
    }
  }

  private step = () => {
    if (!this.context || !this.playing) return;
    this.time = this.context.currentTime - this.origin;
    // Recording runs straight on. Otherwise a loop sends the playhead back to its start.
    if (this.loop && !this.pastEnd && this.time >= this.loop.end) {
      this.time = this.loop.start;
      this.schedule();
    }
    const end = this.length();
    if (!this.pastEnd && this.time >= end) {
      this.time = end;
      return this.pause();
    }
    if (this.click) {
      while (this.nextClick < this.time + 0.12) {
        const beat = Math.round(this.nextClick / this.grid.beat);
        if (this.nextClick >= this.time - 0.01) this.tick(this.origin + this.nextClick, beat % this.grid.beatsPerBar === 0);
        this.nextClick += this.grid.beat;
      }
    }
    this.tell();
    this.frame = requestAnimationFrame(this.step);
  };
}

const zero = () => 0;
const no = () => false;
const none = () => null;
const NOBODY: ReadonlySet<string> = new Set();
const nobody = () => NOBODY;

// The playhead's time, read a few times a second so that only small labels redraw
export function useTime(engine: Engine, perSecond = 10) {
  return useSyncExternalStore(engine.subscribe, () => Math.floor(engine.getTime() * perSecond) / perSecond, zero);
}

export const usePlaying = (engine: Engine) => useSyncExternalStore(engine.subscribe, engine.getPlaying, no);
export const useSolo = (engine: Engine) => useSyncExternalStore(engine.subscribe, engine.getSolo, nobody);
export const useLoop = (engine: Engine) => useSyncExternalStore(engine.subscribe, engine.getLoop, none);
export const useClick = (engine: Engine) => useSyncExternalStore(engine.subscribe, engine.getClick, no);

// The audio side of the studio: one engine for the song, and every track's file loaded, measured and ready to draw
export function useStudioAudio(tracks: Track[], grid: Grid) {
  const [engine] = useState(() => new Engine());
  const [audio, setAudio] = useState<AudioMap>({});
  const asked = useRef(new Set<string>());

  useEffect(() => () => engine.dispose(), [engine]);
  useEffect(() => { engine.setGrid(grid); }, [engine, grid]);

  useEffect(() => {
    engine.setTracks(tracks);
    for (const { url } of tracks) {
      if (asked.current.has(url)) continue;
      asked.current.add(url);
      decode(`${SERVER_URL}${url}`, getToken()).then(
        (buffer) => {
          engine.setBuffer(url, buffer);
          setAudio((all) => ({ ...all, [url]: { status: "ready", duration: buffer.duration, peaks: peaksOf(buffer) } }));
        },
        () => setAudio((all) => ({ ...all, [url]: { status: "error" } }))
      );
    }
  }, [tracks, engine]);

  return { engine, audio };
}
