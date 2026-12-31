"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { TrackSheet, type Line } from "@/components/TrackSheet";

// The product's story, told on one track sheet: a part is missing, a musician asks to join,
// the part is recorded, and the song moves on to the next part. Then it starts again.
const STORY: { caption: string; seconds: number; lines: Line[] }[] = [
  {
    caption: "The song is missing its singer", seconds: 3.6,
    lines: [{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }, { part: "Voice", state: "open", note: "Needs a singer" }, { part: "Bass", state: "blank" }],
  },
  {
    caption: "A singer asks to join", seconds: 2.8,
    lines: [{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }, { part: "Voice", state: "open", note: "A singer asked to join" }, { part: "Bass", state: "blank" }],
  },
  {
    caption: "They record it from home", seconds: 4,
    lines: [{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }, { part: "Voice", state: "recording" }, { part: "Bass", state: "blank" }],
  },
  {
    caption: "On to the next missing part", seconds: 4.2,
    lines: [{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }, { part: "Voice", state: "recorded", fresh: true }, { part: "Bass", state: "open", note: "Needs a bass player" }],
  },
];

const QUERY = "(prefers-reduced-motion: reduce)";
const watch = (onChange: () => void) => {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export function HeroSheet() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = useSyncExternalStore(watch, () => window.matchMedia(QUERY).matches, () => false);
  const running = !paused && !still;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setStep((now) => (now + 1) % STORY.length), STORY[step].seconds * 1000);
    return () => clearTimeout(timer);
  }, [step, running]);

  // Visitors who asked for less motion see the first picture, which says the most, and it stays still
  const shown = still ? 0 : step;
  const { caption, lines } = STORY[shown];

  return (
    <>
      <TrackSheet playing={!still} title="Example song" meta="92 BPM" lines={lines} />
      <figcaption className="mt-3 flex items-center gap-3">
        <span aria-hidden className="flex gap-1">
          {STORY.map((_, i) => <span key={i} className={`h-[3px] w-5 transition-colors duration-500 ${i === shown ? "bg-ink" : "bg-rule-strong"}`} />)}
        </span>
        <span className="mono text-muted min-w-0 truncate">Example<span key={shown} className="fade-in"> · {caption}</span></span>
        {!still && <button type="button" className="mono link ml-auto shrink-0 min-h-11 -my-3" aria-label={paused ? "Play the example" : "Pause the example"} onClick={() => setPaused(!paused)}>{paused ? "Play" : "Pause"}</button>}
      </figcaption>
      <p className="sr-only">An example song with four parts. Guitar and drums are recorded. The voice is missing, so the song needs a singer. A singer asks to join and records the part from home. Then the song moves on to its next missing part, the bass.</p>
    </>
  );
}
