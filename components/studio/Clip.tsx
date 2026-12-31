"use client";

import { memo, useMemo, useRef, useState } from "react";
import { LOUDEST, PEAKS_PER_SECOND, decibels, levelAt, round2, snapTo, timecode, type Track, type TrackUpdate, type VolumePoint } from "@/components/studio/types";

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

// Where a level sits on the clip, from the top: the loudest level is the top edge, silence the bottom
const yOf = (level: number) => (1 - level / LOUDEST) * 100;
const MOST_POINTS = 64;

// The volume line over a clip. Shown faintly whenever the clip has one. While the studio is drawing volume lines it takes
// every click: on the clip to add a point, on a point to drag it. A double click, Delete or Backspace removes a point.
function VolumeLine({ name, points, start, end, pps, width, drawing, onSelect, onChange }: {
  name: string;
  points: VolumePoint[];
  // The stretch of the audio file the clip shows, in seconds
  start: number;
  end: number;
  pps: number;
  width: number;
  drawing: boolean;
  onSelect: () => void;
  onChange: (points: VolumePoint[] | null) => void;
}) {
  const [draft, setDraft] = useState<VolumePoint[] | null>(null);
  const drag = useRef<{ index: number; moved: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const lastPress = useRef({ index: -1, at: 0 });
  const shown = draft ?? points;
  const x = (second: number) => (second - start) * pps;
  const visible = shown.map((point, index) => ({ point, index })).filter(({ point }) => point[0] >= start && point[0] <= end);
  const path = `M0 ${yOf(levelAt(shown, start))}${visible.map(({ point }) => `L${x(point[0])} ${yOf(point[1])}`).join("")}L${width} ${yOf(levelAt(shown, end))}`;

  // The second and the level under the pointer. The level rests on "unchanged" when it comes close, unless Alt is held.
  const under = (event: React.PointerEvent): VolumePoint => {
    const rect = box.current!.getBoundingClientRect();
    const level = Math.min(LOUDEST, Math.max(0, (1 - (event.clientY - rect.top) / rect.height) * LOUDEST));
    return [round2(Math.min(end, Math.max(start, start + (event.clientX - rect.left) / pps))), !event.altKey && Math.abs(level - 1) < 0.06 ? 1 : round2(level)];
  };
  // A point stays between the points before and after it
  const moved = (list: VolumePoint[], index: number, [second, level]: VolumePoint) =>
    list.map((point, i): VolumePoint => (i === index ? [Math.min(list[i + 1]?.[0] ?? end, Math.max(list[i - 1]?.[0] ?? start, second)), level] : point));
  const commit = (list: VolumePoint[]) => onChange(list.length ? list : null);

  const startDrag = (event: React.PointerEvent, index: number, list: VolumePoint[]) => {
    box.current!.setPointerCapture(event.pointerId);
    drag.current = { index, moved: false };
    setDraft(list);
    onSelect();
  };

  if (!drawing) {
    if (!points.length) return null;
    return (
      <svg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox={`0 0 ${width} 100`}>
        <path d={path} fill="none" stroke="var(--sheet)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="var(--ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }

  return (
    <div
      ref={box}
      className="absolute inset-0 z-20 cursor-crosshair touch-none bg-sheet/60"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.button !== 0 || points.length >= MOST_POINTS) return;
        // A click on the clip itself adds a point there, and the same press can drag it
        const made = under(event);
        const list = [...points, made].sort((a, b) => a[0] - b[0]);
        startDrag(event, list.indexOf(made), list);
        drag.current!.moved = true;
      }}
      onPointerMove={(event) => {
        const active = drag.current;
        if (!active || !draft) return;
        active.moved = true;
        setDraft(moved(draft, active.index, under(event)));
      }}
      onPointerUp={() => {
        if (drag.current?.moved && draft) commit(draft);
        drag.current = null;
        setDraft(null);
      }}
      onPointerCancel={() => { drag.current = null; setDraft(null); }}
    >
      <svg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox={`0 0 ${width} 100`}>
        <path d={`M0 ${yOf(1)}H${width}`} stroke="var(--rule-strong)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {visible.map(({ point, index }) => (
        <button
          key={index}
          type="button"
          aria-label={`${name}: volume point at ${timecode(point[0] - start)}, ${decibels(point[1])}. Arrow keys move it, Delete removes it.`}
          className="absolute w-6 h-6 -ml-3 -mt-3 grid place-items-center cursor-grab active:cursor-grabbing group/point"
          style={{ left: x(point[0]), top: `${yOf(point[1])}%` }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.stopPropagation();
            // A second press on the same point, soon after the first, removes it. The browser's own double-click
            // cannot be used: the first press hands the pointer to the clip, so the point never hears it.
            const again = lastPress.current.index === index && event.timeStamp - lastPress.current.at < 400;
            lastPress.current = { index: again ? -1 : index, at: event.timeStamp };
            if (again) return commit(points.filter((_, i) => i !== index));
            startDrag(event, index, points);
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 5 : 1;
            const by: Record<string, VolumePoint> = { ArrowLeft: [-0.05 * step, 0], ArrowRight: [0.05 * step, 0], ArrowUp: [0, 0.05 * step], ArrowDown: [0, -0.05 * step] };
            if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); return commit(points.filter((_, i) => i !== index)); }
            const move = by[event.key];
            if (!move) return;
            event.preventDefault();
            commit(moved(points, index, [round2(point[0] + move[0]), round2(Math.min(LOUDEST, Math.max(0, point[1] + move[1])))]));
          }}
        >
          <span aria-hidden className="block w-2.5 h-2.5 border border-ink bg-sheet group-hover/point:bg-ink group-focus-visible/point:bg-ink" />
        </button>
      ))}
    </div>
  );
}

// One recording on the timeline. Drag it to move it, drag an edge to trim it. The arrow keys do the same.
export function Clip({ track, label, fileLength, peaks, pps, step, drawing, selected, onSelect, onChange }: {
  track: Track;
  // What a screen reader calls this clip: the line's name, and which clip of the line it is
  label: string;
  fileLength: number;
  peaks: number[];
  // How wide one second is drawn
  pps: number;
  // The grid a drag snaps to, in seconds. 0 means no grid.
  step: number;
  // Whether clicking on the clip draws its volume line and does not move it
  drawing: boolean;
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
      <button type="button" aria-pressed={selected} aria-label={`${label}: select and move the clip. Left and right arrow keys move it.`} className={`absolute inset-0 cursor-grab active:cursor-grabbing ${touch}`} {...handlers("move")} />
      <button type="button" aria-label={`${label}: trim the start. Left and right arrow keys trim it.`} className={`${edge} ${touch} left-0 justify-start`} {...handlers("start")}><span className={grip} /></button>
      <button type="button" aria-label={`${label}: trim the end. Left and right arrow keys trim it.`} className={`${edge} ${touch} right-0 justify-end`} {...handlers("end")}><span className={grip} /></button>
      <VolumeLine name={label} points={track.envelope ?? []} start={shape.trimStart} end={shape.trimEnd} pps={pps} width={width} drawing={drawing} onSelect={onSelect} onChange={(envelope) => onChange({ envelope })} />
    </div>
  );
}
