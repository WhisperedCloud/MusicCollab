"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLoop, type Engine } from "@/components/studio/engine";
import { Lane, Playhead, Row } from "@/components/studio/Lane";
import { snapTo, timecode, type AudioMap, type Grid, type Loop, type StudioComment, type Track, type TrackUpdate } from "@/components/studio/types";

// The grid drawn behind every line: a faint line on each beat when there is room, a stronger one on each bar
const gridLines = (grid: Grid, pps: number): React.CSSProperties => {
  const bar = grid.bar * pps;
  const beat = grid.beat * pps;
  const layers = [`repeating-linear-gradient(to right, var(--rule) 0 1px, transparent 1px ${bar}px)`];
  if (beat >= 14) layers.push(`repeating-linear-gradient(to right, color-mix(in srgb, var(--ink) 6%, transparent) 0 1px, transparent 1px ${beat}px)`);
  return { backgroundImage: layers.join(",") };
};

// The ruler along the top of the sheet, counted in bars. Click it to move the playhead, drag along it to set a loop.
// Comments sit on it as numbered marks.
function Ruler({ engine, seconds, pps, step, grid, comments }: { engine: Engine; seconds: number; pps: number; step: number; grid: Grid; comments: StudioComment[] }) {
  const loop = useLoop(engine);
  const [draft, setDraft] = useState<Loop | null>(null);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const shown = draft ?? loop;

  // Bar numbers are written as often as there is room for them
  const bars = useMemo(() => {
    const barWidth = grid.bar * pps;
    const every = [1, 2, 4, 8, 16, 32].find((n) => n * barWidth >= 56) ?? 64;
    return Array.from({ length: Math.ceil(seconds / grid.bar / every) }, (_, i) => i * every);
  }, [grid.bar, pps, seconds]);

  const at = (event: React.PointerEvent<HTMLDivElement>) => Math.max(0, snapTo((event.clientX - event.currentTarget.getBoundingClientRect().left) / pps, event.altKey ? 0 : step));

  return (
    <div className="sticky top-0 z-40 w-max min-w-full md:flex bg-sheet border-b border-ink">
      <div className="max-md:hidden sticky left-0 z-30 w-[17rem] shrink-0 bg-sheet border-r border-rule flex items-end justify-between px-4 pb-2 mono text-muted"><span>Part</span><span>Bar</span></div>
      <div
        className="relative h-11 md:h-12 cursor-pointer touch-pan-x select-none"
        style={{ width: seconds * pps }}
        onPointerDown={(event) => {
          if (event.button !== 0 || event.pointerType === "touch") return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, from: at(event) };
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active || Math.abs(event.clientX - active.x) < 5) return;
          const to = at(event);
          setDraft({ start: Math.min(active.from, to), end: Math.max(active.from, to) });
        }}
        onPointerUp={(event) => {
          const active = drag.current;
          drag.current = null;
          if (draft) { engine.setLoop(draft); setDraft(null); return; }
          // A finger or a plain click moves the playhead
          engine.seek(active ? active.from : at(event));
        }}
        onPointerCancel={() => { drag.current = null; setDraft(null); }}
      >
        {bars.map((bar) => (
          <span key={bar} aria-hidden className="absolute bottom-0 h-3 border-l border-rule-strong" style={{ left: bar * grid.bar * pps }}>
            <span className="absolute bottom-3 left-1.5 mono num text-muted">{bar + 1}</span>
          </span>
        ))}
        {shown && (
          <span aria-hidden className="absolute bottom-0 h-2.5 bg-ink" style={{ left: shown.start * pps, width: (shown.end - shown.start) * pps }} />
        )}
        {comments.map((comment, i) => (
          <button
            key={comment.id}
            type="button"
            aria-label={`Comment ${i + 1} at ${timecode(comment.timestamp)}: ${comment.text}`}
            title={comment.text}
            className="absolute inset-y-0 w-11 flex flex-col items-start group/mark"
            style={{ left: comment.timestamp * pps }}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={() => engine.seek(comment.timestamp)}
          >
            <span className="mt-1 min-w-5 h-5 px-1 grid place-items-center border border-ink bg-sheet font-mono text-[0.6875rem] num leading-none group-hover/mark:bg-ink group-hover/mark:text-paper transition-colors">{i + 1}</span>
            <span aria-hidden className="absolute inset-y-0 left-0 w-px bg-ink" />
          </button>
        ))}
        <Playhead />
      </div>
    </div>
  );
}

// The working track sheet: a ruler, then one ruled line for each part, with one or more clips on it. It scrolls sideways through the song.
export function Timeline({ engine, lines: rows, audio, drawing, comments, seconds, pps, step, grid, selectedId, solo, statusOf, recordingFrom, pending, empty, onSelect, onChange, onSolo, onEdit }: {
  engine: Engine;
  // The clips of the song, line by line
  lines: Track[][];
  audio: AudioMap;
  // Whether clicking on a clip draws its volume line
  drawing: boolean;
  // Comments in the order of their moment in the song
  comments: StudioComment[];
  // How many seconds of timeline to draw
  seconds: number;
  // How wide one second is drawn
  pps: number;
  // The grid clips and the playhead snap to, in seconds. 0 means no grid.
  step: number;
  grid: Grid;
  selectedId: string | null;
  solo: ReadonlySet<string>;
  statusOf: (trackId: string) => string | undefined;
  // The moment a recording started, while one is being made
  recordingFrom: number | null;
  // A track that is on its way, for example "Uploading…"
  pending: string;
  empty: React.ReactNode;
  onSelect: (trackId: string) => void;
  onChange: (trackId: string, updates: TrackUpdate) => void;
  onSolo: (trackId: string) => void;
  onEdit: (trackId: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const width = seconds * pps;

  // Moves every playhead line without redrawing the sheet, and keeps the playhead in view while the song plays
  useEffect(() => {
    const place = () => {
      const box = scroller.current;
      if (!box) return;
      const x = engine.getTime() * pps;
      box.style.setProperty("--playhead", `${x}px`);
      if (!engine.getPlaying()) return;
      // On a phone the name column is above the timeline, not beside it
      const lead = window.matchMedia("(min-width: 768px)").matches ? 272 : 0;
      const seen = box.clientWidth - lead;
      if (x < box.scrollLeft || x > box.scrollLeft + seen - 24) box.scrollLeft = Math.max(0, x - 24);
    };
    place();
    return engine.subscribe(place);
  }, [engine, pps]);

  const seek = (seconds: number) => engine.seek(snapTo(seconds, step));
  const lines = useMemo(() => gridLines(grid, pps), [grid, pps]);

  return (
    <div ref={scroller} className="flex-1 min-w-0 overflow-auto overscroll-contain bg-sheet">
      <Ruler engine={engine} seconds={seconds} pps={pps} step={step} grid={grid} comments={comments} />
      <div style={{ "--grid": lines.backgroundImage } as React.CSSProperties}>
        {rows.map((clips, i) => (
          <Lane key={clips[0].id} engine={engine} clips={clips} index={i} audio={audio} width={width} pps={pps} step={step} drawing={drawing}
            selectedId={clips.some((clip) => clip.id === selectedId) ? selectedId : null} soloed={solo.has(clips[0].id)} status={clips.map((clip) => statusOf(clip.id)).find(Boolean)}
            onSelect={onSelect} onChange={onChange} onSolo={onSolo} onEdit={onEdit} onSeek={seek} />
        ))}
        {recordingFrom !== null && (
          <Row width={width} pps={pps} head={<div className="h-full flex items-center gap-2 px-4"><span className="rec-dot shrink-0 mx-2" /><span className="mono text-record">Recording</span></div>}>
            <span aria-hidden className="absolute inset-y-1.5 border border-record bg-record-soft" style={{ left: recordingFrom * pps, width: `calc(var(--playhead, 0px) - ${recordingFrom * pps}px)` }} />
          </Row>
        )}
        {pending && <Row width={width} pps={pps} head={<div className="h-full flex items-center px-4"><span role="status" className="mono text-muted">{pending}</span></div>} />}
      </div>
      {!rows.length && recordingFrom === null && !pending && <div className="sticky left-0 p-4 md:p-8">{empty}</div>}
    </div>
  );
}
