"use client";

import { Pause, Play, SkipBack, Square } from "lucide-react";
import { usePlaying, useTime, type Engine } from "@/components/studio/engine";
import { Meter } from "@/components/studio/Meter";
import { barBeat, timecode, type Grid } from "@/components/studio/types";

export type RecordingState = "idle" | "starting" | "counting" | "recording" | "saving";

// The playhead's time, written out. It redraws by itself while the song plays.
export function TimeCode({ engine }: { engine: Engine }) {
  return <>{timecode(useTime(engine))}</>;
}

function BarBeat({ engine, grid }: { engine: Engine; grid: Grid }) {
  return <>{barBeat(useTime(engine, 20), grid)}</>;
}

const RECORD_LABEL: Record<RecordingState, string> = { idle: "Record", starting: "Starting…", counting: "Count-in…", recording: "Stop", saving: "Saving…" };

// The bar at the bottom of the studio: play, back to the start, record, add audio, play an instrument, the time, and the level of the whole mix
export function Transport({ engine, length, grid, recording, uploading, onRecord, onUpload, onInstrument }: {
  engine: Engine;
  length: number;
  grid: Grid;
  recording: RecordingState;
  uploading: boolean;
  onRecord: () => void;
  onUpload: () => void;
  onInstrument: () => void;
}) {
  const playing = usePlaying(engine);
  const busy = recording !== "idle";

  return (
    <div role="region" aria-label="Transport" className="shrink-0 bg-sheet border-t border-ink pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center gap-2 md:gap-3 px-3 md:px-5 h-16">
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn" aria-label="Back to the start" disabled={busy} onClick={() => engine.seek(0)}><SkipBack size={18} /></button>
          <button type="button" className="icon-btn !text-ink border border-ink" aria-label={playing ? "Pause" : "Play"} disabled={busy || !length} onClick={engine.toggle}>
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          </button>
        </div>

        {recording === "recording" ? (
          <button type="button" className="btn btn-danger" onClick={onRecord}><Square size={12} fill="currentColor" aria-hidden />Stop</button>
        ) : (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={onRecord}>
            <span aria-hidden className="w-2.5 h-2.5 rounded-full bg-record" />
            {RECORD_LABEL[recording]}
          </button>
        )}
        <button type="button" className="btn btn-quiet max-[420px]:!px-3" disabled={busy || uploading} onClick={onUpload}>{uploading ? "Uploading…" : <><span className="max-[420px]:hidden">Upload audio</span><span className="min-[421px]:hidden">Upload</span></>}</button>
        <button type="button" className="btn btn-quiet max-sm:!px-3" disabled={busy} aria-label="Play an instrument" onClick={onInstrument}><span className="max-sm:hidden">Instrument</span><span aria-hidden className="sm:hidden">Keys</span></button>

        <div className="ml-auto flex items-center gap-4 min-w-0">
          {recording === "recording" && <span role="status" className="max-md:hidden flex items-center gap-2 mono text-record"><span className="rec-dot" />Recording</span>}
          <div className="max-lg:hidden w-28" title="The level of the whole mix"><p className="mono text-muted mb-1.5">Mix level</p><Meter engine={engine} /></div>
          <p className="text-right leading-tight">
            <span className="block font-mono num text-[1.0625rem] md:text-xl tracking-tight" title="Time"><TimeCode engine={engine} /></span>
            <span className="block mono num text-muted whitespace-nowrap"><span title="Bar and beat">Bar <BarBeat engine={engine} grid={grid} /></span><span className="max-sm:hidden"> · of {timecode(length)}</span></span>
          </p>
        </div>
      </div>
    </div>
  );
}
