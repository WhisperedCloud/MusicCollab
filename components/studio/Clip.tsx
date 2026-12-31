"use client";

import { memo, useMemo, useRef, useState } from "react";
import { PEAKS_PER_SECOND, round2, snapTo, type Track, type TrackUpdate } from "@/components/studio/types";

type Shape = { offset: number; trimStart: number; trimEnd: number };
type Mode = "move" | "start" | "end";

// The shortest a clip can be trimmed to, in seconds
const SHORTEST = 0.2;

// Where a clip ends up after its body or one of its edges has been dragged by `by` seconds.
// With a grid step, the edge that moves lands on the nearest line of the grid.
function reshape(mode: Mode, from: Shape, by: number, fileLength: number, step: number): Shape {
  if (mode === "move") return { ...from, offset: round2(Math.max(0, snapTo(from.offset + by, step))) };
  if (mode === "end") {
    const end = snapTo(from.offset + from.trimEnd - from.trimStart + by, step);
    return { ...from, trimEnd: round2(Math.min(fileLength, Math.max(from.trimStart + SHORTEST, end - from.offset + from.trimStart))) };
  }
  // The start edge cannot pass the start of the file or the start of the song
  const start = snapTo(from.offset + by, step);
  const trimStart = round2(Math.min(from.trimEnd - SHORTEST, Math.max(0, from.trimStart - from.offset, from.trimStart + start - from.offset)));
  return { ...from, trimStart, offset: round2(from.offset + trimStart - from.trimStart) };
}

const changed = (mode: Mode, shape: Shape): TrackUpdate =>
  mode === "move" ? { offset: shape.offset } : mode === "end" ? { trimEnd: shape.trimEnd } : { offset: shape.offset, trimStart: shape.trimStart };

// The sound of a whole file as one filled shape. The clip shows the part of it that is not trimmed away.
const Waveform = memo(function Waveform({ peaks, width }: { peaks: number[]; width: number }) {
  const path = useMemo(() => {
    if (!peaks.length) return "";
    const top = peaks.map((peak, i) => `${i === 0 ? "M" : "L"}${i} ${(20 - Math.max(0.4, peak * 19)).toFixed(1)}`).join("");
    let bottom = "";
    for (let i = peaks.length - 1; i >= 0; i--) bottom += `L${i} ${(20 + Math.max(0.4, peaks[i] * 19)).toFixed(1)}`;
    return `${top}${bottom}Z`;
  }, [peaks]);
  return (
    <svg aria-hidden width={width} height="100%" viewBox={`0 0 ${Math.max(1, peaks.length - 1)} 40`} preserveAspectRatio="none" className="block max-w-none">
      <path d={path} fill="currentColor" />
    </svg>
  );
});

// One recording on the timeline. Drag it to move it, drag an edge to trim it. The arrow keys do the same.
export function Clip({ track, fileLength, peaks, pps, step, selected, onSelect, onChange }: {
  track: Track;
  fileLength: number;
  peaks: number[];
  // How wide one second is drawn
  pps: number;
  // The grid a drag snaps to, in seconds. 0 means no grid.
  step: number;
  selected: boolean;
  onSelect: () => void;
  onChange: (updates: TrackUpdate) => void;
}) {
  const [draft, setDraft] = useState<Shape | null>(null);
  const drag = useRef<{ mode: Mode; x: number; from: Shape } | null>(null);
  const saved: Shape = { offset: track.offset, trimStart: track.trimStart, trimEnd: Math.min(track.trimEnd ?? fileLength, fileLength) };
  const shape = draft ?? saved;
  const length = shape.trimEnd - shape.trimStart;
  const width = Math.max(8, length * pps);

  const handlers = (mode: Mode) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      // With a finger, the first touch selects the clip and the sheet still scrolls. A selected clip can be dragged.
      if (event.pointerType === "touch" && !selected) return onSelect();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { mode, x: event.clientX, from: saved };
      onSelect();
    },
    onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => {
      const active = drag.current;
      if (!active) return;
      const distance = event.clientX - active.x;
      // A small movement is a click, not a drag
      if (!draft && Math.abs(distance) < 3) return;
      // Holding Alt moves freely, off the grid
      setDraft(reshape(active.mode, active.from, distance / pps, fileLength, event.altKey ? 0 : step));
    },
    onPointerUp: () => {
      if (drag.current && draft) onChange(changed(drag.current.mode, draft));
      drag.current = null;
      setDraft(null);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDraft(null);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const by = (step > 0 && !event.altKey ? step : event.shiftKey ? 1 : 0.1) * (event.key === "ArrowLeft" ? -1 : 1);
      onSelect();
      onChange(changed(mode, reshape(mode, saved, by, fileLength, 0)));
    },
    // The lane under the clip moves the playhead when clicked. A click on the clip should not.
    onClick: (event: React.MouseEvent) => event.stopPropagation(),
  });

  const fadeIn = Math.min(track.fadeIn, length) * pps;
  const fadeOut = Math.min(track.fadeOut, length - Math.min(track.fadeIn, length)) * pps;
  const edge = "absolute inset-y-0 w-4 max-md:w-7 z-10 cursor-ew-resize flex items-center group/edge";
  const grip = "block w-[3px] h-1/2 bg-ink opacity-30 group-hover/edge:opacity-100 group-focus-visible/edge:opacity-100 transition-opacity";
  const touch = selected ? "touch-none" : "touch-auto";

  return (
    <div
      className={`absolute inset-y-1.5 overflow-hidden border bg-sheet ${selected ? "border-ink outline outline-1 outline-ink" : "border-rule-strong"} ${track.isMuted ? "opacity-45" : ""}`}
      style={{ left: shape.offset * pps, width }}
    >
      <div className="absolute inset-y-1 left-0 text-ink pointer-events-none" style={{ transform: `translateX(${-shape.trimStart * pps}px)` }}>
        <Waveform peaks={peaks} width={(peaks.length / PEAKS_PER_SECOND) * pps} />
      </div>
      {(fadeIn > 0 || fadeOut > 0) && (
        <svg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox={`0 0 ${width} 40`}>
          {fadeIn > 0 && <><path d={`M0 0H${fadeIn}L0 40Z`} fill="var(--sheet)" opacity="0.82" /><path d={`M0 40L${fadeIn} 0`} stroke="var(--ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" /></>}
          {fadeOut > 0 && <><path d={`M${width} 0H${width - fadeOut}L${width} 40Z`} fill="var(--sheet)" opacity="0.82" /><path d={`M${width - fadeOut} 0L${width} 40`} stroke="var(--ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" /></>}
        </svg>
      )}
      <button type="button" aria-pressed={selected} aria-label={`${track.name}: select and move the clip. Left and right arrow keys move it.`} className={`absolute inset-0 cursor-grab active:cursor-grabbing ${touch}`} {...handlers("move")} />
      <button type="button" aria-label={`${track.name}: trim the start. Left and right arrow keys trim it.`} className={`${edge} ${touch} left-0 justify-start`} {...handlers("start")}><span className={grip} /></button>
      <button type="button" aria-label={`${track.name}: trim the end. Left and right arrow keys trim it.`} className={`${edge} ${touch} right-0 justify-end`} {...handlers("end")}><span className={grip} /></button>
    </div>
  );
}
