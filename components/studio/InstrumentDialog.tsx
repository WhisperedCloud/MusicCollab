"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Square } from "lucide-react";
import { errorText } from "@/lib/community";
import { encodeWav } from "@/components/studio/audio";
import { Dialog } from "@/components/studio/Dialog";
import { useClick, type Engine } from "@/components/studio/engine";
import { DRUMS, INSTRUMENTS, noteName, play, quantised, renderTake, type InstrumentId, type TakeNote, type Voice } from "@/components/studio/instruments";
import type { Grid } from "@/components/studio/types";

// The computer keys that play notes, from C upwards: the home row is the white keys, the row above it the black ones
const KEYS = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k", "o", "l", "p", ";"];
const BLACK = new Set([1, 3, 6, 8, 10]);
// The screen keyboard shows two octaves and the C above them
const SPAN = 25;
const QUANTISE = [{ key: "off", label: "Off: as played" }, { key: "quarter", label: "To a quarter of a beat" }, { key: "beat", label: "To the beat" }] as const;
type Quantise = (typeof QUANTISE)[number]["key"];
type Midi = { state: "off" | "none" | "unsupported" | "blocked"; names: string[] };

// What is being played and recorded right now. It lives outside React so that a key answers at once.
interface Session { context: AudioContext | null; out: GainNode | null; voices: Map<number, Voice>; open: Map<number, TakeNote>; notes: TakeNote[]; from: number | null }

function InstrumentPanel({ engine, grid, onSave, onClose }: { engine: Engine; grid: Grid; onSave: (take: Blob, name: string, from: number) => Promise<void>; onClose: () => void }) {
  const click = useClick(engine);
  const [instrument, setInstrument] = useState<InstrumentId>("piano");
  const [octave, setOctave] = useState(4);
  const [down, setDown] = useState<ReadonlySet<number>>(new Set());
  const [state, setState] = useState<"idle" | "counting" | "recording" | "saving">("idle");
  const [quantise, setQuantise] = useState<Quantise>("off");
  const [midi, setMidi] = useState<Midi>({ state: "off", names: [] });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const session = useRef<Session>({ context: null, out: null, voices: new Map(), open: new Map(), notes: [], from: null });
  const live = useRef({ instrument, octave });
  useEffect(() => { live.current = { instrument, octave }; }, [instrument, octave]);

  const about = INSTRUMENTS.find((item) => item.id === instrument)!;
  const base = (octave + 1) * 12;
  const drums = instrument === "drums";

  // Where the song is as the player hears it: the speakers are a moment behind the engine
  const heard = useCallback(() => engine.now() - engine.latency(), [engine]);

  const noteOn = useCallback((key: number, velocity = 0.8) => {
    const now = session.current;
    if (key < 0 || key > 127 || now.voices.has(key)) return;
    if (!now.context) {
      now.context = new AudioContext({ latencyHint: "interactive" });
      now.out = now.context.createGain();
      now.out.connect(now.context.destination);
    }
    if (now.context.state === "suspended") void now.context.resume();
    now.voices.set(key, play(now.context, now.out!, live.current.instrument, key, velocity, now.context.currentTime));
    if (now.from !== null) now.open.set(key, { midi: key, velocity, start: Math.max(0, heard() - now.from), end: 0 });
    setDown((keys) => new Set(keys).add(key));
  }, [heard]);

  const noteOff = useCallback((key: number) => {
    const now = session.current;
    const voice = now.voices.get(key);
    if (!voice) return;
    voice.stop(now.context!.currentTime);
    now.voices.delete(key);
    const open = now.open.get(key);
    if (open && now.from !== null) {
      now.open.delete(key);
      now.notes.push({ ...open, end: Math.max(open.start + 0.03, heard() - now.from) });
    }
    setDown((keys) => { const next = new Set(keys); next.delete(key); return next; });
  }, [heard]);

  const allOff = useCallback(() => { for (const key of [...session.current.voices.keys()]) noteOff(key); }, [noteOff]);

  // The window's own sound ends with the window, and so does a take that was not stopped
  useEffect(() => {
    const now = session.current;
    return () => {
      if (now.from !== null) engine.pause();
      now.from = null;
      void now.context?.close();
      now.context = null;
    };
  }, [engine]);

  // The computer's keys: two rows play notes, Z and X move an octave
  useEffect(() => {
    const typing = (event: KeyboardEvent) => event.target instanceof Element && !!event.target.closest("select, input, textarea");
    const keyOf = (event: KeyboardEvent) => { const index = KEYS.indexOf(event.key.toLowerCase()); return index < 0 ? null : (live.current.octave + 1) * 12 + index; };
    const onDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || typing(event)) return;
      const key = event.key.toLowerCase();
      if (key === "z") return setOctave((value) => Math.max(1, value - 1));
      if (key === "x") return setOctave((value) => Math.min(6, value + 1));
      const played = keyOf(event);
      if (played === null) return;
      event.preventDefault();
      noteOn(played);
    };
    const onUp = (event: KeyboardEvent) => { const played = keyOf(event); if (played !== null) noteOff(played); };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", allOff);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); window.removeEventListener("blur", allOff); };
  }, [noteOn, noteOff, allOff]);

  // A MIDI keyboard plays the same notes, with the force of each key
  const access = useRef<MIDIAccess | null>(null);
  const connectMidi = useCallback(async () => {
    if (typeof navigator.requestMIDIAccess !== "function") return setMidi({ state: "unsupported", names: [] });
    try {
      const granted = await navigator.requestMIDIAccess();
      access.current = granted;
      const listen = () => {
        const names: string[] = [];
        granted.inputs.forEach((input) => {
          names.push(input.name ?? "MIDI keyboard");
          input.onmidimessage = (message) => {
            const [status, key, force] = message.data ?? [];
            const kind = status & 0xf0;
            if (kind === 0x90 && force > 0) noteOn(key, force / 127);
            else if (kind === 0x80 || kind === 0x90) noteOff(key);
          };
        });
        setMidi({ state: "none", names });
      };
      listen();
      granted.onstatechange = listen;
    } catch {
      setMidi({ state: "blocked", names: [] });
    }
  }, [noteOn, noteOff]);
  useEffect(() => () => { access.current?.inputs.forEach((input) => { input.onmidimessage = null; }); }, []);

  const start = async () => {
    setError("");
    setNote("");
    engine.pause();
    const now = session.current;
    now.notes = [];
    now.open.clear();
    if (engine.getClick()) {
      setState("counting");
      await engine.countIn();
    }
    const from = engine.getTime();
    await engine.play(true);
    now.from = from;
    setState("recording");
  };

  const stop = async () => {
    const now = session.current;
    const from = now.from ?? 0;
    allOff();
    now.from = null;
    engine.pause();
    engine.seek(from);
    if (!now.notes.length) { setState("idle"); return setNote("No notes were played, so nothing was saved."); }
    setState("saving");
    try {
      const step = quantise === "beat" ? grid.beat : quantise === "quarter" ? grid.beat / 4 : 0;
      const notes = quantised(now.notes, step, from);
      await onSave(encodeWav(await renderTake(instrument, notes)), about.name, from);
      setNote(`Saved ${notes.length} note${notes.length === 1 ? "" : "s"} as a new track. Record another take, or close this window.`);
    } catch (problem) {
      setError(`The take was not saved. ${errorText(problem)}`);
    } finally {
      setState("idle");
    }
  };

  const busy = state !== "idle";
  // Sliding a pressed pointer along the keys plays each one it reaches
  const sliding = useRef(false);
  const keyProps = (key: number) => ({
    onPointerDown: (event: React.PointerEvent) => { if (event.button !== 0) return; event.preventDefault(); (event.target as Element).releasePointerCapture?.(event.pointerId); sliding.current = true; noteOn(key); },
    onPointerEnter: () => { if (sliding.current) noteOn(key); },
    onPointerLeave: () => noteOff(key),
    onPointerUp: () => { sliding.current = false; noteOff(key); },
    onPointerCancel: () => { sliding.current = false; noteOff(key); },
    onKeyDown: (event: React.KeyboardEvent) => { if ((event.key === "Enter" || event.key === " ") && !event.repeat) { event.preventDefault(); noteOn(key); } },
    onKeyUp: (event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") noteOff(key); },
    onBlur: () => noteOff(key),
  });
  const keys = Array.from({ length: SPAN }, (_, i) => base + i);
  const whites = keys.filter((key) => !BLACK.has(key % 12));
  const label = (key: number) => (drums ? DRUMS[key % 12] : noteName(key));

  // One numbered step of the window: its number and name on a ruled line, a short note on the right, then its controls
  const step = (number: string, id: string, title: string, note: string, children: React.ReactNode, first = false) => (
    <section aria-labelledby={id} className={first ? "" : "mt-6"}>
      <div className="flex items-baseline gap-3 pb-2 border-b border-rule">
        <span aria-hidden className="mono num text-muted">{number}</span>
        <h3 id={id}>{title}</h3>
        <p className="t-small text-muted ml-auto text-right max-sm:hidden">{note}</p>
      </div>
      <div className="pt-4">{children}</div>
    </section>
  );

  return (
    <div onPointerUp={() => { sliding.current = false; }}>
      {step("01", "instrument-choose", "Choose", "The sound, and how you play it.", (
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label htmlFor="instrument" className="label">Instrument</label>
            <select id="instrument" className="field" value={instrument} disabled={busy} onChange={(event) => { allOff(); setInstrument(event.target.value as InstrumentId); }}>
              {INSTRUMENTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <p className="hint">{about.about}</p>
          </div>
          <div aria-labelledby="instrument-midi">
            <p id="instrument-midi" className="label">MIDI keyboard</p>
            {(midi.state === "off" || midi.state === "blocked") && <button type="button" className="btn btn-quiet w-full" onClick={connectMidi}>Use a MIDI keyboard</button>}
            {midi.state === "none" && <p className="field flex items-center gap-2 truncate"><span aria-hidden className={`w-2 h-2 shrink-0 border border-ink ${midi.names.length ? "bg-ink" : ""}`} />{midi.names.length ? midi.names.join(", ") : "No keyboard found"}</p>}
            {midi.state === "unsupported" && <p className="field flex items-center text-muted">Not in this browser</p>}
            <p role="status" className="hint">
              {midi.state === "off" && "Optional. The browser asks for your permission first."}
              {midi.state === "unsupported" && "This browser cannot use MIDI keyboards. The keys on the screen and on your computer still work."}
              {midi.state === "blocked" && "MIDI is blocked for this site. Allow it in your browser\u2019s settings, then try again."}
              {midi.state === "none" && (midi.names.length ? `Connected: ${midi.names.join(", ")}. Play a key.` : "MIDI is on, but no keyboard was found. Plug one in and it works at once.")}
            </p>
          </div>
        </div>
      ), true)}

      {step("02", "instrument-play", "Play", "Try it before you record.", (
        <>
          <div className="flex items-center justify-between gap-4 mb-3">
            <p className="t-small text-muted max-sm:hidden">Use the letters shown on the keys. Z and X change the octave.</p>
            <div role="group" aria-label="Octave" className="flex items-center gap-2 ml-auto">
              <button type="button" className="btn btn-quiet btn-sm !px-3 min-w-10" aria-label="One octave lower (Z)" disabled={octave <= 1} onClick={() => setOctave(octave - 1)}>−</button>
              <p className="mono num text-muted whitespace-nowrap w-24 text-center" aria-live="polite">{noteName(base)} to {noteName(base + SPAN - 1)}</p>
              <button type="button" className="btn btn-quiet btn-sm !px-3 min-w-10" aria-label="One octave higher (X)" disabled={octave >= 6} onClick={() => setOctave(octave + 1)}>+</button>
            </div>
          </div>
          <div className="overflow-x-auto -mx-5 md:-mx-6 px-5 md:px-6">
            <div role="group" aria-label="Keyboard" className="relative h-36 select-none touch-none" style={{ minWidth: whites.length * 34 }}>
              <div className="absolute inset-0 flex">
                {whites.map((key) => (
                  <button key={key} type="button" aria-label={label(key)} aria-pressed={down.has(key)} {...keyProps(key)}
                    className={`relative flex-1 border border-ink -ml-px first:ml-0 rounded-b-[3px] flex flex-col items-center justify-end pb-1.5 transition-colors duration-75 ${down.has(key) ? "bg-ink text-paper" : "bg-sheet"}`}>
                    {drums && <span className="absolute top-[4.25rem] font-mono text-[0.5625rem] leading-none uppercase [writing-mode:vertical-rl] rotate-180 opacity-70">{DRUMS[key % 12]}</span>}
                    <span className="font-mono text-[0.6875rem] leading-none opacity-60">{key % 12 === 0 && !drums ? noteName(key) : ""}</span>
                    <span className="font-mono text-[0.6875rem] leading-none mt-1 uppercase max-sm:hidden">{KEYS[key - base] ?? ""}</span>
                  </button>
                ))}
              </div>
              {keys.filter((key) => BLACK.has(key % 12)).map((key) => (
                <button key={key} type="button" aria-label={label(key)} aria-pressed={down.has(key)} {...keyProps(key)}
                  className={`absolute top-0 h-[58%] border border-ink rounded-b-[3px] flex items-end justify-center pb-1 transition-colors duration-75 ${down.has(key) ? "bg-rule-strong text-ink" : "bg-ink text-paper"}`}
                  style={{ left: `${((whites.filter((white) => white < key).length - 0.3) / whites.length) * 100}%`, width: `${(0.6 / whites.length) * 100}%` }}>
                  <span className="font-mono text-[0.625rem] leading-none uppercase max-sm:hidden">{KEYS[key - base] ?? ""}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ))}

      {step("03", "instrument-take", "Record a take", "Saved as audio on a new track.", (
        <>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 items-end">
            <div>
              <label htmlFor="instrument-quantise" className="label">Tidy the timing</label>
              <select id="instrument-quantise" className="field" value={quantise} disabled={busy} onChange={(event) => setQuantise(event.target.value as Quantise)}>
                {QUANTISE.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              {state === "recording"
                ? <button type="button" className="btn btn-danger flex-1" onClick={stop}><Square size={12} fill="currentColor" aria-hidden />Stop and save</button>
                : <button type="button" className="btn flex-1" disabled={busy} onClick={start}><span aria-hidden className="w-2.5 h-2.5 rounded-full bg-record" />{state === "counting" ? "Count-in…" : state === "saving" ? "Saving…" : "Record a take"}</button>}
              <button type="button" className="btn btn-quiet" disabled={state === "saving"} onClick={onClose}>Close</button>
            </div>
          </div>
          {state === "recording"
            ? <p role="status" className="mt-3 flex items-center gap-2 mono text-record"><span className="rec-dot" />Recording. Play now.</p>
            : note && state === "idle"
              ? <p role="status" className="hint">{note}</p>
              : <p className="hint">The song plays from the playhead while you play along. {click ? "The click is on, so one bar is counted in first." : "Turn on Click in the toolbar to get one bar counted in."}</p>}
          {error && <p role="alert" className="error">{error}</p>}
        </>
      ))}
    </div>
  );
}

// The window for the studio's built-in instruments: choose one, play it from the screen, the computer's keys or a MIDI keyboard,
// and record a take over the song
export function InstrumentDialog({ open, onClose, ...rest }: { open: boolean } & React.ComponentProps<typeof InstrumentPanel>) {
  return (
    <Dialog open={open} onClose={onClose} title="Instrument" width="46rem">
      {open && <InstrumentPanel onClose={onClose} {...rest} />}
    </Dialog>
  );
}
