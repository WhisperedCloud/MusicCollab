"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/studio/Dialog";

const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

// The pitch of a short stretch of sound in hertz, or 0 when there is no clear note.
// It compares the sound with itself shifted in time: the shift where it matches best is one cycle of the note.
export function pitchOf(samples: Float32Array, rate: number): number {
  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
  if (Math.sqrt(energy / samples.length) < 0.01) return 0;

  const longest = Math.floor(rate / 60);
  const shortest = Math.floor(rate / 1200);
  const size = samples.length - longest;
  const match = new Float32Array(longest + 1);
  for (let lag = shortest - 1; lag <= longest; lag++) {
    let sum = 0;
    let power = 0;
    for (let i = 0; i < size; i++) {
      sum += samples[i] * samples[i + lag];
      power += samples[i] * samples[i] + samples[i + lag] * samples[i + lag];
    }
    match[lag] = power > 0 ? (2 * sum) / power : 0;
  }
  // The first strong peak, not the strongest one: a note also matches itself two cycles later
  let best = 0;
  for (let lag = shortest; lag < longest; lag++) if (match[lag] > best) best = match[lag];
  if (best < 0.6) return 0;
  for (let lag = shortest; lag < longest; lag++) {
    if (match[lag] > best * 0.92 && match[lag] >= match[lag - 1] && match[lag] >= match[lag + 1]) {
      const [a, b, c] = [match[lag - 1], match[lag], match[lag + 1]];
      const shift = a + c - 2 * b !== 0 ? (0.5 * (a - c)) / (a - 2 * b + c) : 0;
      return rate / (lag + shift);
    }
  }
  return 0;
}

// The nearest note to a pitch, and how many hundredths of a semitone the pitch is away from it
export function noteOf(hertz: number) {
  const number = 69 + 12 * Math.log2(hertz / 440);
  const nearest = Math.round(number);
  return { name: NOTES[((nearest % 12) + 12) % 12], octave: Math.floor(nearest / 12) - 1, cents: Math.round((number - nearest) * 100) };
}

type Heard = { name: string; octave: number; cents: number; hertz: number } | null;

function Tuner() {
  const [heard, setHeard] = useState<Heard>(null);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const level = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    let closed = false;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError("This browser cannot listen to a microphone here.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      } catch {
        return setError("The microphone is blocked or missing. Allow it in your browser's settings, then open the tuner again.");
      }
      if (closed) return stream.getTracks().forEach((track) => track.stop());
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      setListening(true);
      let quiet = 0;
      let last = 0;
      const listen = (now: number) => {
        frame = requestAnimationFrame(listen);
        analyser.getFloatTimeDomainData(samples);
        let peak = 0;
        for (let i = 0; i < samples.length; i += 8) peak = Math.max(peak, Math.abs(samples[i]));
        if (level.current) level.current.style.transform = `scaleX(${Math.min(1, peak).toFixed(3)})`;
        // Ten readings a second are enough, and steadier to read
        if (now - last < 100) return;
        last = now;
        const hertz = pitchOf(samples, context!.sampleRate);
        if (hertz) { quiet = 0; setHeard({ ...noteOf(hertz), hertz }); }
        else if (++quiet > 8) setHeard(null);
      };
      frame = requestAnimationFrame(listen);
    })();

    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
    };
  }, []);

  if (error) return <p role="alert" className="error !mt-0">{error}</p>;

  const cents = heard?.cents ?? 0;
  const inTune = !!heard && Math.abs(cents) <= 5;
  const advice = !heard ? "Play one note." : inTune ? "In tune." : cents < 0 ? "Too low. Tune up." : "Too high. Tune down.";

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <p className="font-serif text-[4rem] leading-none tracking-[-0.02em] num" aria-hidden>{heard ? <>{heard.name}<span className="text-[1.5rem] text-muted align-top ml-1">{heard.octave}</span></> : "—"}</p>
        <p className="mono num text-muted text-right">{heard ? <>{heard.hertz.toFixed(1)} Hz<br />{cents > 0 ? "+" : cents < 0 ? "−" : ""}{Math.abs(cents)} cents</> : listening ? "Listening" : "Starting…"}</p>
      </div>
      <div aria-hidden className="relative h-10 mt-5 border-x border-rule-strong">
        <span className="absolute inset-x-0 top-1/2 h-px bg-rule-strong" />
        <span className="absolute left-1/2 inset-y-0 w-px bg-ink" />
        {heard && <span className={`absolute top-1 bottom-1 w-[3px] -ml-px transition-[left] duration-100 ${inTune ? "bg-ink" : "bg-record"}`} style={{ left: `${50 + Math.max(-50, Math.min(50, cents))}%` }} />}
      </div>
      <div aria-hidden className="flex justify-between mono text-muted mt-1"><span>Low</span><span>In tune</span><span>High</span></div>
      <p role="status" aria-live="polite" className="mt-5 font-medium">{heard && <span className="sr-only">{heard.name} {heard.octave}. </span>}{advice}</p>
      <p className="mono text-muted mt-5 mb-1.5">Microphone level</p>
      <span aria-hidden className="block h-[3px] bg-rule overflow-hidden"><span ref={level} className="block h-full origin-left bg-ink" style={{ transform: "scaleX(0)" }} /></span>
      <p className="hint">Use this to check that your microphone hears you before you record. Nothing is recorded here.</p>
    </div>
  );
}

// A tuner for the instrument in front of the microphone
export function TunerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Tuner">
      {open && <Tuner />}
    </Dialog>
  );
}
