"use client";

import { useState } from "react";
import { errorText } from "@/lib/community";
import type { CleanUpTask } from "@/components/studio/audio";
import { Dialog } from "@/components/studio/Dialog";
import type { Track } from "@/components/studio/types";

export const CLEAN_UP: Record<CleanUpTask, { action: string; busy: string; suffix: string }> = {
  vocal_removal: { action: "Remove vocals", busy: "Removing vocals…", suffix: "no vocals" },
  noise_cleaning: { action: "Reduce noise", busy: "Reducing noise…", suffix: "less noise" },
};

// Everything that can be done to one track: rename it, copy, level or reverse it, clean up its audio, or delete it
function TrackForm({ track, ready, cleaning, cleanBusy, cleanError, onRename, onDuplicate, onNormalise, onReverse, onCleanUp, onDelete, onClose }: {
  track: Track;
  // Whether the track's audio has loaded
  ready: boolean;
  // The clean-up running on this track, if any
  cleaning: CleanUpTask | null;
  // Whether a clean-up is running on any track. One runs at a time.
  cleanBusy: boolean;
  cleanError: string;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  onNormalise: () => void;
  onReverse: () => void;
  onCleanUp: (task: CleanUpTask) => void;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(track.name);
  const [nameError, setNameError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const rename = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setNameError("Give the track a name.");
    if (name.trim() !== track.name) onRename(name.trim());
    onClose();
  };

  const remove = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await onDelete();
      onClose();
    } catch (problem) {
      setDeleteError(errorText(problem));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-7">
      <form onSubmit={rename} noValidate>
        <label htmlFor="track-name" className="label">Name</label>
        <div className="flex gap-2">
          <input id="track-name" className="field" value={name} maxLength={80} autoComplete="off" aria-invalid={!!nameError} aria-describedby={nameError ? "track-name-error" : undefined} onChange={(event) => { setName(event.target.value); setNameError(""); }} />
          <button type="submit" className="btn">Save</button>
        </div>
        {nameError && <p id="track-name-error" role="alert" className="error">{nameError}</p>}
      </form>

      <section aria-labelledby="track-edit" className="pt-5 border-t border-rule">
        <h3 id="track-edit">Edit the clip</h3>
        <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onDuplicate(); onClose(); }}>Duplicate</button>
          <button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onNormalise(); onClose(); }}>Normalise volume</button>
          <button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onReverse(); onClose(); }}>Reverse</button>
        </div>
        <p className="hint">Duplicate places a copy right after this clip. Normalise sets the volume so the loudest note sits just under full level. Reverse adds a new track that plays this clip backwards.</p>
      </section>

      <section aria-labelledby="track-clean" className="pt-5 border-t border-rule">
        <h3 id="track-clean">Clean up the audio</h3>
        <p className="hint">A cleaned copy is added as a new track. This track stays as it is. Reduce noise turns down steady hiss and room sound. Remove vocals uses a trained model to separate the voice from the instruments; it takes about half as long as the recording lasts.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {(Object.keys(CLEAN_UP) as CleanUpTask[]).map((task) => (
            <button key={task} type="button" className="btn btn-quiet" disabled={!ready || cleanBusy} onClick={() => onCleanUp(task)}>{cleaning === task ? CLEAN_UP[task].busy : CLEAN_UP[task].action}</button>
          ))}
        </div>
        {cleaning
          ? <p role="status" className="hint">You can close this window. The new track appears when it is ready.</p>
          : cleanBusy && <p className="hint">Another track is being cleaned up. Wait until it is ready.</p>}
        {cleanError && !cleaning && <p role="alert" className="error">{cleanError}</p>}
      </section>

      <section aria-labelledby="track-delete" className="pt-5 border-t border-rule">
        <h3 id="track-delete">Delete this track</h3>
        {confirming ? (
          <>
            <p className="mt-1.5">Delete “{track.name}” for every member? This cannot be undone.</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <button type="button" className="btn btn-danger" disabled={deleting} onClick={remove}>{deleting ? "Deleting…" : "Yes, delete it"}</button>
              <button type="button" className="btn btn-quiet" disabled={deleting} onClick={() => setConfirming(false)}>Keep it</button>
            </div>
            {deleteError && <p role="alert" className="error">{deleteError}</p>}
          </>
        ) : (
          <button type="button" className="btn btn-danger mt-3" onClick={() => setConfirming(true)}>Delete track</button>
        )}
      </section>
    </div>
  );
}

// The window that opens from a track's "more" button
export function TrackDialog({ track, onClose, ...rest }: { track: Track | null } & Omit<React.ComponentProps<typeof TrackForm>, "track">) {
  return (
    <Dialog open={!!track} onClose={onClose} title="Track">
      {track && <TrackForm key={track.id} track={track} onClose={onClose} {...rest} />}
    </Dialog>
  );
}
