"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { shape } from "@/lib/instruments";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const BARS = 120;

// The player on a song's public page: play, see how far it has got, and move to any point
export function SongPlayer({ id, src, title }: { id: string; src: string; title: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  // Fewer, wider-spaced bars on a phone, so they stay separate lines
  const wave = (count: number, className: string, style?: React.CSSProperties) => (
    <svg aria-hidden viewBox={`0 0 ${count * 5} 32`} preserveAspectRatio="none" className={`absolute inset-0 w-full h-full ${count === BARS ? "max-sm:hidden" : "sm:hidden"} ${className}`} style={style}>
      <path d={shape(id, count).map((h, i) => { const y = 2 + h * 13; return `M${i * 5 + 2.5} ${(16 - y).toFixed(1)}v${(y * 2).toFixed(1)}`; }).join("")} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  const part = length ? time / length : 0;

  const toggle = () => {
    const element = audio.current;
    if (!element) return;
    if (element.paused) element.play().catch(() => setFailed(true)); else element.pause();
  };

  return (
    <div>
      <audio ref={audio} src={src} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onError={() => setFailed(true)} />
      <div className="flex items-center gap-4 md:gap-6">
        <button type="button" className="w-14 h-14 shrink-0 inline-flex items-center justify-center bg-ink text-paper rounded-[3px] hover:opacity-85 transition-opacity disabled:opacity-40" aria-label={playing ? `Pause ${title}` : `Play ${title}`} disabled={failed} onClick={toggle}>
          {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
        <div className="relative flex-1 h-14 min-w-0">
          {[BARS, 48].map((count) => (
            <span key={count}>
              {wave(count, "text-rule-strong")}
              {wave(count, "text-ink", { clipPath: `inset(0 ${(100 - part * 100).toFixed(2)}% 0 0)` })}
            </span>
          ))}
          <input type="range" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer focus-visible:opacity-100 focus-visible:[appearance:auto] accent-ink" aria-label="Position in the song" aria-valuetext={`${clock(time)} of ${clock(length)}`} min={0} max={length || 1} step={0.1} value={time} disabled={!length}
            onChange={(e) => { const to = Number(e.target.value); if (audio.current) audio.current.currentTime = to; setTime(to); }} />
        </div>
      </div>
      <p className="mono num text-muted mt-3 flex justify-between"><span>{playing ? "Playing" : time > 0 ? "Paused" : "Ready to play"}</span><span>{clock(time)} / {length ? clock(length) : "–:––"}</span></p>
      {failed && <p role="alert" className="error">This song could not be played. Try again in a moment.</p>}
    </div>
  );
}

// Copies the page's address, so the song can be sent to anyone
export function CopyLink({ path, className = "btn btn-quiet" }: { path?: string; className?: string }) {
  const [state, setState] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(path ? new URL(path, window.location.origin).href : window.location.href);
      setState("Link copied");
    } catch {
      setState("Could not copy");
    }
    setTimeout(() => setState(""), 2500);
  };
  return <button type="button" className={className} onClick={copy}><span aria-live="polite">{state || "Copy link"}</span></button>;
}
