"use client";

import { useSolo, type Engine } from "@/components/studio/engine";
import { Meter } from "@/components/studio/Meter";
import { FLAT, clipSpan, decibels, type MixKey, type Track, type TrackUpdate } from "@/components/studio/types";

const signed = (value: number, unit: string) => (value === 0 ? `0 ${unit}` : `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)} ${unit}`);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const side = (value: number) => (Math.abs(value) < 0.005 ? "Centre" : `${value < 0 ? "Left" : "Right"} ${Math.round(Math.abs(value) * 100)}`);
const secondsText = (value: number) => (value === 0 ? "Off" : `${value.toFixed(1)} s`);

// One control of the mixer: its name, its value in words, and a slider. Double-click the slider to put it back.
function Control({ id, label, hint, value, min, max, step, rest, text, onChange }: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  // The value the control goes back to
  rest: number;
  text: string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-medium" title={hint}>{label}</label>
        <span className="mono num text-muted">{text}</span>
      </div>
      <input
        id={id} type="range" className="w-full max-md:h-10" min={min} max={max} step={step} value={value} aria-valuetext={text} title={hint ? `${hint} Double-click to reset.` : "Double-click to reset."}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={() => onChange(rest)}
      />
    </div>
  );
}

const pressed = (on: boolean) => `btn btn-sm max-md:!min-h-10 ${on ? "" : "btn-quiet"}`;

// Every track at a glance: mute, solo, level and volume. Choosing a name opens that track's channel.
function Overview({ engine, tracks, solo, onSelect, onChange, onSolo }: { engine: Engine; tracks: Track[]; solo: ReadonlySet<string>; onSelect: (trackId: string) => void; onChange: (trackId: string, updates: TrackUpdate) => void; onSolo: (trackId: string) => void }) {
  if (!tracks.length) return <p className="px-5 py-6 text-muted">No tracks yet. Upload audio or record a part, then mix it here.</p>;
  return (
    <ol>
      {tracks.map((track, i) => (
        <li key={track.id} className="px-5 py-3 border-b border-rule">
          <div className="flex items-center gap-2">
            <span className="mono num text-muted w-6 shrink-0">{String(i + 1).padStart(2, "0")}</span>
            <button type="button" className="min-w-0 flex-1 text-left font-medium truncate link max-md:h-10" onClick={() => onSelect(track.id)}>{track.name}</button>
            <button type="button" className={pressed(track.isMuted)} aria-pressed={track.isMuted} aria-label={`${track.isMuted ? "Unmute" : "Mute"} ${track.name}`} onClick={() => onChange(track.id, { isMuted: !track.isMuted })}>M</button>
            <button type="button" className={pressed(solo.has(track.id))} aria-pressed={solo.has(track.id)} aria-label={`${solo.has(track.id) ? "Stop playing" : "Play"} ${track.name} alone`} onClick={() => onSolo(track.id)}>S</button>
          </div>
          <div className="flex items-center gap-3 pl-8 mt-1">
            <input type="range" className="flex-1 max-md:h-10" min={0} max={1.5} step={0.01} value={track.volume} aria-label={`Volume of ${track.name}`} aria-valuetext={decibels(track.volume)}
              style={{ "--fill": `${(track.volume / 1.5) * 100}%` } as React.CSSProperties}
              onChange={(event) => onChange(track.id, { volume: Number(event.target.value) })} onDoubleClick={() => onChange(track.id, { volume: 1 })} />
            <span className="mono num text-muted w-16 text-right shrink-0">{decibels(track.volume)}</span>
          </div>
          <Meter engine={engine} trackId={track.id} className="ml-8 mt-1" />
        </li>
      ))}
    </ol>
  );
}

// The mixer. With a track selected it shows that track's whole channel; with none, every track's volume.
export function MixPanel({ engine, tracks, leads, selectedId, onSelect, onChange, onSolo }: {
  engine: Engine;
  tracks: Track[];
  // The first clip of every line: the mixer has one channel for each line
  leads: Track[];
  selectedId: string | null;
  onSelect: (trackId: string | null) => void;
  onChange: (trackId: string, updates: TrackUpdate) => void;
  onSolo: (trackId: string) => void;
}) {
  const solo = useSolo(engine);
  const track = tracks.find((t) => t.id === selectedId);

  if (!track) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="px-5 py-4 border-b border-rule">
          <p className="mono text-muted mb-2">Mix level</p>
          <Meter engine={engine} />
          <p className="hint">Choose a line to shape its tone, space and fades. A limiter on the whole mix keeps loud parts from distorting.</p>
        </div>
        <Overview engine={engine} tracks={leads} solo={solo} onSelect={onSelect} onChange={onChange} onSolo={onSolo} />
      </div>
    );
  }

  const set = (updates: TrackUpdate) => onChange(track.id, updates);
  const length = clipSpan(track, engine.getBuffer(track.url)?.duration).length;
  const longestFade = Math.max(0.1, Math.min(10, Math.round(length * 10) / 10));
  const touched = (Object.keys(FLAT) as MixKey[]).some((key) => track[key] !== FLAT[key]);
  const soloed = solo.has(track.id);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="px-5 py-4 border-b border-rule">
        <button type="button" className="link mono text-muted" onClick={() => onSelect(null)}>← All tracks</button>
        <h2 className="t-h3 mt-2 break-words">{track.name}</h2>
        <Meter engine={engine} trackId={track.id} className="mt-3" />
        <div className="flex flex-wrap gap-2 mt-4">
          <button type="button" className={pressed(track.isMuted)} aria-pressed={track.isMuted} onClick={() => set({ isMuted: !track.isMuted })}>Mute</button>
          <button type="button" className={pressed(soloed)} aria-pressed={soloed} onClick={() => onSolo(track.id)}>Solo</button>
          <button type="button" className="btn btn-quiet btn-sm max-md:!min-h-10 ml-auto" disabled={!touched} onClick={() => set(FLAT)}>Reset sound</button>
        </div>
      </div>

      <section aria-label="Level" className="px-5 py-4 border-b border-rule space-y-4">
        <p className="mono text-muted">Level</p>
        <Control id="mix-volume" label="Volume" value={track.volume} min={0} max={1.5} step={0.01} rest={1} text={decibels(track.volume)} onChange={(volume) => set({ volume })} />
        <Control id="mix-pan" label="Pan" hint="Where the track sits between the left and right speaker." value={track.pan} min={-1} max={1} step={0.02} rest={0} text={side(track.pan)} onChange={(pan) => set({ pan })} />
      </section>

      <section aria-label="Tone" className="px-5 py-4 border-b border-rule space-y-4">
        <p className="mono text-muted">Tone</p>
        <Control id="mix-low" label="Low" hint="Bass and warmth, below 200 Hz." value={track.eqLow} min={-12} max={12} step={0.5} rest={0} text={signed(track.eqLow, "dB")} onChange={(eqLow) => set({ eqLow })} />
        <Control id="mix-mid" label="Mid" hint="Body and presence, around 1 kHz." value={track.eqMid} min={-12} max={12} step={0.5} rest={0} text={signed(track.eqMid, "dB")} onChange={(eqMid) => set({ eqMid })} />
        <Control id="mix-high" label="High" hint="Air and brightness, above 5 kHz." value={track.eqHigh} min={-12} max={12} step={0.5} rest={0} text={signed(track.eqHigh, "dB")} onChange={(eqHigh) => set({ eqHigh })} />
      </section>

      <section aria-label="Dynamics" className="px-5 py-4 border-b border-rule space-y-4">
        <p className="mono text-muted">Dynamics</p>
        <Control id="mix-compressor" label="Compressor" hint="Evens out loud and quiet notes." value={track.compressor} min={0} max={1} step={0.01} rest={0} text={percent(track.compressor)} onChange={(compressor) => set({ compressor })} />
        <Control id="mix-drive" label="Drive" hint="Adds grit, from warm to distorted." value={track.distortion} min={0} max={1} step={0.01} rest={0} text={percent(track.distortion)} onChange={(distortion) => set({ distortion })} />
      </section>

      <section aria-label="Space" className="px-5 py-4 border-b border-rule space-y-4">
        <p className="mono text-muted">Space</p>
        <Control id="mix-reverb" label="Reverb" hint="Puts the track in a room." value={track.reverb} min={0} max={1} step={0.01} rest={0} text={percent(track.reverb)} onChange={(reverb) => set({ reverb })} />
        <Control id="mix-delay" label="Echo" hint="Repeats in time with the song's tempo." value={track.delay} min={0} max={1} step={0.01} rest={0} text={percent(track.delay)} onChange={(delay) => set({ delay })} />
      </section>

      <section aria-label="Fades" className="px-5 py-4 space-y-4">
        <p className="mono text-muted">Fades of the selected clip</p>
        <Control id="mix-fade-in" label="Fade in" value={Math.min(track.fadeIn, longestFade)} min={0} max={longestFade} step={0.1} rest={0} text={secondsText(track.fadeIn)} onChange={(fadeIn) => set({ fadeIn })} />
        <Control id="mix-fade-out" label="Fade out" value={Math.min(track.fadeOut, longestFade)} min={0} max={longestFade} step={0.1} rest={0} text={secondsText(track.fadeOut)} onChange={(fadeOut) => set({ fadeOut })} />
      </section>
    </div>
  );
}
