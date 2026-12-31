"use client";

import { useClick, useLoop, type Engine } from "@/components/studio/engine";
import { SNAPS, ZOOMS, type Snap } from "@/components/studio/types";

const group = "flex items-center gap-1.5 pr-3 mr-3 border-r border-rule last:border-0 last:mr-0 last:pr-0 shrink-0";
const tool = "btn btn-quiet btn-sm max-md:!min-h-10 whitespace-nowrap";

// The editing tools above the sheet: undo, cut and copy, the volume line, the grid, the zoom, the loop and the click.
// On a narrow screen the row scrolls sideways.
export function Toolbar({ engine, canUndo, canRedo, hasSelection, snap, pps, drawing, onDraw, onUndo, onRedo, onSplit, onDuplicate, onSnap, onZoom, onLoop }: {
  engine: Engine;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  snap: Snap;
  pps: number;
  // Whether clicking on a clip draws its volume line
  drawing: boolean;
  onDraw: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onSnap: (snap: Snap) => void;
  onZoom: (pps: number) => void;
  onLoop: () => void;
}) {
  const loop = useLoop(engine);
  const click = useClick(engine);
  const zoom = ZOOMS.indexOf(pps);

  return (
    <div role="toolbar" aria-label="Editing tools" className="shrink-0 flex items-center overflow-x-auto bg-paper border-b border-rule px-3 md:px-5 h-12">
      <div className={group}>
        <button type="button" className={tool} disabled={!canUndo} title="Undo (Ctrl or ⌘ + Z)" onClick={onUndo}>Undo</button>
        <button type="button" className={tool} disabled={!canRedo} title="Redo (Shift + Ctrl or ⌘ + Z)" onClick={onRedo}>Redo</button>
      </div>
      <div className={group}>
        <button type="button" className={tool} disabled={!hasSelection} title="Cut the selected clip in two at the playhead (S)" onClick={onSplit}>Split</button>
        <button type="button" className={tool} disabled={!hasSelection} title="Copy the selected clip and place it right after (Ctrl or ⌘ + D)" onClick={onDuplicate}>Duplicate</button>
      </div>
      <div className={group}>
        <button type="button" className={tool} aria-pressed={drawing} title="Draw volume changes along a clip. Click on a clip to add a point, drag a point to move it, double-click it to remove it. (V)" onClick={onDraw}>
          <span aria-hidden className={`w-2 h-2 border border-ink ${drawing ? "bg-ink" : ""}`} />Volume line
        </button>
      </div>
      <div className={group}>
        <label htmlFor="studio-snap" className="mono text-muted">Snap</label>
        <select id="studio-snap" className="field !w-auto !min-h-9 max-md:!min-h-10 !py-0 !pr-8" value={snap} title="Clips and the playhead land on this grid. Hold Alt to move freely." onChange={(event) => onSnap(event.target.value as Snap)}>
          {SNAPS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className={group}>
        <span className="mono text-muted">Zoom</span>
        <button type="button" className={`${tool} !px-3 min-w-10`} aria-label="Zoom out" disabled={zoom <= 0} onClick={() => onZoom(ZOOMS[zoom - 1])}>−</button>
        <button type="button" className={`${tool} !px-3 min-w-10`} aria-label="Zoom in" disabled={zoom >= ZOOMS.length - 1} onClick={() => onZoom(ZOOMS[zoom + 1])}>+</button>
      </div>
      <div className={group}>
        <button type="button" className={tool} aria-pressed={!!loop} title="Repeat a stretch of the song. Drag along the bar ruler to choose it. (L)" onClick={onLoop}>
          <span aria-hidden className={`w-2 h-2 border border-ink ${loop ? "bg-ink" : ""}`} />Loop
        </button>
        <button type="button" className={tool} aria-pressed={click} title="A click on every beat while the song plays, and one bar before a recording (K)" onClick={() => engine.setClick(!click)}>
          <span aria-hidden className={`w-2 h-2 border border-ink ${click ? "bg-ink" : ""}`} />Click
        </button>
      </div>
    </div>
  );
}
