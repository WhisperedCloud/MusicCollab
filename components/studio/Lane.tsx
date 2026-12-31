"use client";

import { memo } from "react";
import { MoreHorizontal } from "lucide-react";
import { Clip } from "@/components/studio/Clip";
import type { Engine } from "@/components/studio/engine";
import { Meter } from "@/components/studio/Meter";
import { clipSpan, decibels, type AudioMap, type Track, type TrackUpdate } from "@/components/studio/types";

// The line that shows where the song is. It follows the --playhead value the timeline sets.
export function Playhead() {
  return <span aria-hidden className="absolute inset-y-0 left-0 z-20 w-px bg-ink pointer-events-none will-change-transform" style={{ transform: "translateX(var(--playhead, 0px))" }} />;
}

// The frame every line of the sheet shares: a name column that stays in view, then the timeline.
// On a phone the name column sits above the timeline and is as wide as the screen.
export function Row({ head, children, width, pps, onSeek, className = "" }: { head: React.ReactNode; children?: React.ReactNode; width: number; pps: number; onSeek?: (seconds: number) => void; className?: string }) {
  return (
    <div className={`w-max min-w-full md:flex border-b border-rule ${className}`}>
      <div className="sticky left-0 z-30 w-screen md:w-[17rem] shrink-0 bg-sheet md:border-r border-rule h-11 md:h-[4.5rem]">{head}</div>
      <div
        className="relative h-14 md:h-[4.5rem] max-md:border-t border-rule"
        style={{ width, backgroundImage: "var(--grid)" }}
        onClick={onSeek && ((event) => onSeek((event.clientX - event.currentTarget.getBoundingClientRect().left) / pps))}
      >
        {children}
        <Playhead />
      </div>
    </div>
  );
}

// The two small switches every track has: M silences it, S plays it alone
function Switch({ on, letter, label, onClick }: { on: boolean; letter: string; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick}
      className={`grid place-items-center w-7 h-7 max-md:w-10 max-md:h-10 shrink-0 border rounded-[3px] font-mono text-[0.75rem] leading-none transition-colors ${on ? "bg-ink text-paper border-ink" : "border-rule-strong text-muted hover:text-ink hover:border-ink"}`}>
      {letter}
    </button>
  );
}

// A line is drawn again only when one of its own clips, or the audio of one of them, has changed
type LaneProps = {
  engine: Engine;
  // The clips on this line. The first one gives the line its name, its volume and its mute.
  clips: Track[];
  index: number;
  audio: AudioMap;
  width: number;
  pps: number;
  step: number;
  // Whether clicking on a clip draws its volume line
  drawing: boolean;
  // The selected clip, when it is on this line
  selectedId: string | null;
  soloed: boolean;
  // What is being done to a clip of this line right now, for example "Removing vocals…"
  status?: string;
  onSelect: (trackId: string) => void;
  onChange: (trackId: string, updates: TrackUpdate) => void;
  onSolo: (trackId: string) => void;
  onEdit: (trackId: string) => void;
  onSeek: (seconds: number) => void;
};
const sameLane = (a: LaneProps, b: LaneProps) =>
  (Object.keys(a) as (keyof LaneProps)[]).every((key) => key === "clips" || key === "audio" || a[key] === b[key]) &&
  a.clips.length === b.clips.length && a.clips.every((clip, i) => clip === b.clips[i] && a.audio[clip.url] === b.audio[clip.url]);

// One part of the song: its number, name, mute, solo, level and volume, and its recordings on the timeline
export const Lane = memo(function Lane({ engine, clips, index, audio, width, pps, step, drawing, selectedId, soloed, status, onSelect, onChange, onSolo, onEdit, onSeek }: LaneProps) {
  const track = clips[0];
  const selected = selectedId !== null;
  return (
    <Row
      width={width}
      pps={pps}
      onSeek={onSeek}
      head={
        <div className={`h-full flex flex-col justify-center gap-1 pl-4 pr-1 md:pr-2 ${selected ? "shadow-[inset_3px_0_0_var(--ink)]" : ""}`}>
          <div className="flex items-center gap-2">
            <span className="mono num text-muted w-6 shrink-0">{String(index + 1).padStart(2, "0")}</span>
            <button type="button" className="min-w-0 flex-1 text-left leading-tight max-md:h-10" aria-label={`Select ${track.name}`} onClick={() => onSelect(selectedId ?? track.id)}>
              <span className={`block font-medium truncate ${track.isMuted ? "text-muted line-through" : ""}`}>{track.name}</span>
              {status ? <span role="status" className="block mono text-muted truncate">{status}</span> : clips.length > 1 && <span className="block mono text-muted truncate md:hidden">{clips.length} clips</span>}
            </button>
            <Switch on={track.isMuted} letter="M" label={`${track.isMuted ? "Unmute" : "Mute"} ${track.name}`} onClick={() => onChange(track.id, { isMuted: !track.isMuted })} />
            <Switch on={soloed} letter="S" label={`${soloed ? "Stop playing" : "Play"} ${track.name} alone`} onClick={() => onSolo(track.id)} />
            <button type="button" className="icon-btn max-md:!w-10 max-md:!h-10 md:!w-7 md:!h-7" aria-label={`More for ${track.name}: rename, copy, change, clean up, delete`} onClick={() => onEdit(selectedId ?? track.id)}><MoreHorizontal size={18} /></button>
          </div>
          <div className="max-md:hidden flex items-center gap-2 pl-8">
            <input
              type="range" min={0} max={1.5} step={0.01} value={track.volume}
              aria-label={`Volume of ${track.name}`} aria-valuetext={decibels(track.volume)}
              className="flex-1"
              style={{ "--fill": `${(track.volume / 1.5) * 100}%` } as React.CSSProperties}
              onChange={(event) => onChange(track.id, { volume: Number(event.target.value) })}
              onDoubleClick={() => onChange(track.id, { volume: 1 })}
            />
            <Meter engine={engine} trackId={track.id} className="w-14 shrink-0" />
          </div>
        </div>
      }
    >
      {clips.map((clip) => {
        const file = audio[clip.url];
        const label = clips.length > 1 ? `${clip.name}, clip ${clips.indexOf(clip) + 1} of ${clips.length}` : clip.name;
        return file?.status === "ready" ? (
          <Clip key={clip.id} track={clip} label={label} fileLength={file.duration} peaks={file.peaks} pps={pps} step={step} drawing={drawing} selected={clip.id === selectedId} onSelect={() => onSelect(clip.id)} onChange={(updates) => onChange(clip.id, updates)} />
        ) : file?.status === "error" ? (
          <p key={clip.id} role="alert" className="absolute inset-y-1.5 flex items-center px-3 border border-record bg-record-soft text-record t-small whitespace-nowrap" style={{ left: clip.offset * pps }}>This audio could not be read.</p>
        ) : (
          <p key={clip.id} role="status" className="absolute inset-y-1.5 flex items-center px-3 border border-dashed border-rule-strong mono text-muted whitespace-nowrap overflow-hidden" style={{ left: clip.offset * pps, minWidth: clipSpan(clip).length * pps }}>Loading audio…</p>
        );
      })}
    </Row>
  );
}, sameLane);
