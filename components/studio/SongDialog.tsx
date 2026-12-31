"use client";

import { useRef, useState } from "react";
import { errorText } from "@/lib/community";
import { Dialog } from "@/components/studio/Dialog";
import { SHORTCUTS } from "@/components/studio/types";

const SIGNATURES = ["4/4", "3/4", "2/4", "5/4", "6/8", "7/8", "9/8", "12/8"];


type Settings = { title: string; bpm: number; timeSignature: string };

function SongForm({ song, onSave, onClose }: { song: Settings; onSave: (changes: Settings) => Promise<void>; onClose: () => void }) {
  const [title, setTitle] = useState(song.title);
  const [bpm, setBpm] = useState(String(song.bpm));
  const [timeSignature, setTimeSignature] = useState(song.timeSignature);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const taps = useRef<number[]>([]);

  // Tapping the beat a few times sets the tempo to the pace of the taps
  const tap = () => {
    const now = performance.now();
    const recent = [...taps.current.filter((time) => now - time < 2500), now].slice(-6);
    taps.current = recent;
    if (recent.length < 3) return;
    const gap = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
    setBpm(String(Math.min(240, Math.max(40, Math.round(60000 / gap)))));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const tempo = Number(bpm);
    if (!title.trim()) return setError("Give the song a title.");
    if (!Number.isInteger(tempo) || tempo < 40 || tempo > 240) return setError("Tempo must be a whole number from 40 to 240.");
    setBusy(true);
    setError("");
    try {
      await onSave({ title: title.trim(), bpm: tempo, timeSignature });
      onClose();
    } catch (problem) {
      setError(errorText(problem));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="song-title" className="label">Title</label>
          <input id="song-title" className="field" value={title} maxLength={100} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="song-bpm" className="label">Tempo (BPM)</label>
            <div className="flex gap-2">
              <input id="song-bpm" className="field" inputMode="numeric" value={bpm} disabled={busy} aria-describedby="song-tempo-hint" onChange={(event) => setBpm(event.target.value.replace(/\D/g, "").slice(0, 3))} />
              <button type="button" className="btn btn-quiet shrink-0" disabled={busy} title="Tap the beat a few times" onClick={tap}>Tap</button>
            </div>
          </div>
          <div>
            <label htmlFor="song-signature" className="label">Time signature</label>
            <select id="song-signature" className="field" value={timeSignature} disabled={busy} onChange={(event) => setTimeSignature(event.target.value)}>
              {SIGNATURES.map((signature) => <option key={signature}>{signature}</option>)}
            </select>
          </div>
        </div>
        <p id="song-tempo-hint" className="hint !mt-0">The tempo sets the bar grid, the click and the timing of the echo, for every member. It does not speed up or slow down audio that is already recorded.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
        </div>
      </form>

      <section aria-labelledby="song-keys" className="pt-5 border-t border-rule max-md:hidden">
        <h3 id="song-keys">Keyboard</h3>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 t-small">
          {SHORTCUTS.map(([keys, does]) => <div key={keys} className="contents"><dt className="font-mono text-[0.8125rem] whitespace-nowrap">{keys}</dt><dd className="text-muted">{does}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}

// The song's title, tempo and time signature, and the list of keyboard shortcuts
export function SongDialog({ open, song, onSave, onClose }: { open: boolean; song: Settings; onSave: (changes: Settings) => Promise<void>; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Song settings" width="34rem">
      {open && <SongForm song={song} onSave={onSave} onClose={onClose} />}
    </Dialog>
  );
}
