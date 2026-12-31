"use client";

import { useState } from "react";
import { errorText } from "@/lib/community";
import type { CleanUpTask } from "@/components/studio/audio";
import { Dialog } from "@/components/studio/Dialog";
import type { Track } from "@/components/studio/types";

const semitones = (amount: number) => `${amount > 0 ? "+" : "−"}${Math.abs(amount)} semitone${Math.abs(amount) === 1 ? "" : "s"}`;

// Every job the audio service does: what its button says, what the line says while it runs, and what the copy is called
export const CLEAN_UP: Record<CleanUpTask, { action: string; busy: string; suffix: (amount: number) => string }> = {
  noise_cleaning: { action: "Reduce noise", busy: "Reducing noise…", suffix: () => "less noise" },
  hum_removal: { action: "Remove hum", busy: "Removing hum…", suffix: () => "no hum" },
  vocal_removal: { action: "Remove vocals", busy: "Removing vocals…", suffix: () => "no vocals" },
  speed: { action: "Change speed", busy: "Changing speed…", suffix: (amount) => `${Math.round(amount * 100)}% speed` },
  pitch: { action: "Change pitch", busy: "Changing pitch…", suffix: semitones },
};
const CLEAN_ABOUT: Partial<Record<CleanUpTask, string>> = {
  noise_cleaning: "Turns down steady hiss and room sound.",
  hum_removal: "Cuts the low buzz of mains electricity, at 50 or 60 Hz, and its overtones.",
  vocal_removal: "A trained model separates the voice from the instruments. It takes about half as long as the recording lasts.",
};
const CLEANERS: CleanUpTask[] = ["noise_cleaning", "hum_removal", "vocal_removal"];
const SPEEDS = [0.5, 0.75, 0.9, 1.1, 1.25, 1.5, 2];
const PITCHES = [12, 7, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -7, -12];

// One thing the window can do: its name, what it does, and its control on the right
function Row({ title, about, children }: { title: string; about: string; children?: React.ReactNode }) {
  return (
    <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-3 items-center py-4 border-t border-rule">
      <div>
        <h3 className="!text-[0.9375rem]">{title}</h3>
        <p className="t-small text-muted mt-0.5">{about}</p>
      </div>
      {children}
    </div>
  );
}

// Everything that can be done to one clip and its line: rename the line, copy, level or reverse the clip, move it to another line,
// shape its volume, change its speed or pitch, clean up its audio, or delete it
function TrackForm({ track, leads, mates, ready, cleaning, cleanBusy, cleanError, onMove, onVolumePoint, onClearVolume, onRename, onDuplicate, onNormalise, onReverse, onCleanUp, onDelete, onClose }: {
  track: Track;
  // The first clip of every line of the song
  leads: Track[];
  // How many clips are on this clip's line, itself included
  mates: number;
  // Puts the clip on the line of that first clip, or on a line of its own
  onMove: (leadId: string | null) => void;
  onVolumePoint: () => void;
  onClearVolume: () => void;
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
  // `amount` is the speed (1 is unchanged) or the number of semitones
  onCleanUp: (task: CleanUpTask, amount?: number) => void;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(track.name);
  const [nameError, setNameError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [speed, setSpeed] = useState(0.75);
  const [pitch, setPitch] = useState(2);
  const [tab, setTab] = useState(0);
  // What the audio service is doing, shown under the jobs it runs
  const working = (
    <>
      {cleaning
        ? <p role="status" className="hint">You can close this window. The new track appears when it is ready.</p>
        : cleanBusy && <p className="hint">Another track is being worked on. Wait until it is ready.</p>}
      {cleanError && !cleaning && <p role="alert" className="error">{cleanError}</p>}
    </>
  );
  // The other lines this clip could move to. Its own line is the one whose first clip shares its line key.
  const own = leads.find((lead) => (lead.lane ?? lead.id) === (track.lane ?? track.id));
  const others = leads.filter((lead) => lead !== own);
  const [target, setTarget] = useState(others[0]?.id ?? "");
  const number = (lead: Track) => String(leads.indexOf(lead) + 1).padStart(2, "0");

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

  const TABS = [
    ["track-edit", "Clip", "Copy, level or reverse this clip."],
    ["track-line", "Line", mates > 1 ? `This clip shares line ${own ? number(own) : ""} with ${mates - 1} other clip${mates === 2 ? "" : "s"}.` : "This clip is alone on its line."],
    ["track-volume", "Volume line", "Volume changes drawn along the clip."],
    ["track-speed", "Speed and pitch", "A changed copy is added as a new track. This one stays as it is."],
    ["track-clean", "Clean up", "A cleaned copy is added as a new track. This one stays as it is."],
    ["track-delete", "Delete", mates > 1 ? "Removes this clip. The rest of the line stays." : "Removes this track from the song."],
  ] as const;
  const tabKey = (event: React.KeyboardEvent) => {
    const next = { ArrowDown: tab + 1, ArrowRight: tab + 1, ArrowUp: tab - 1, ArrowLeft: tab - 1, Home: 0, End: TABS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = (next + TABS.length) % TABS.length;
    setTab(to);
    document.getElementById(TABS[to][0])?.focus();
  };
  // One panel of the window. Only the chosen one shows.
  const panel = (index: number, children: React.ReactNode) => (
    <section role="tabpanel" aria-labelledby={TABS[index][0]} hidden={tab !== index} className="min-w-0">
      <p className="t-small text-muted pb-4">{TABS[index][2]}</p>
      {children}
    </section>
  );

  return (
    <div>
      <form onSubmit={rename} noValidate>
        <label htmlFor="track-name" className="label">{mates > 1 ? "Name of the line" : "Name"}</label>
        <div className="flex gap-2">
          <input id="track-name" className="field" value={name} maxLength={80} autoComplete="off" aria-invalid={!!nameError} aria-describedby={nameError ? "track-name-error" : undefined} onChange={(event) => { setName(event.target.value); setNameError(""); }} />
          <button type="submit" className="btn">Save</button>
        </div>
        {nameError && <p id="track-name-error" role="alert" className="error">{nameError}</p>}
      </form>

      <div className="mt-6 border-t border-ink md:grid md:grid-cols-[11.5rem_minmax(0,1fr)]">
        <div role="tablist" aria-label="What to do with this clip" aria-orientation="vertical" className="flex md:flex-col max-md:overflow-x-auto max-md:border-b max-md:border-rule md:border-r md:border-rule md:py-3 md:pr-4">
          {TABS.map(([id, label], index) => (
            <button key={id} id={id} type="button" role="tab" aria-selected={tab === index} tabIndex={tab === index ? 0 : -1} onClick={(event) => { setTab(index); event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }} onKeyDown={tabKey}
              className={`shrink-0 flex items-baseline gap-3 text-left px-3 min-h-11 md:min-h-10 items-center whitespace-nowrap transition-colors ${tab === index ? "bg-ink text-paper" : "text-ink hover:bg-paper"}`}>
              <span aria-hidden className={`font-mono text-[0.6875rem] num ${tab === index ? "opacity-70" : "text-muted"}`}>{String(index + 1).padStart(2, "0")}</span>
              <span className="text-[0.9375rem] font-medium">{label}</span>
            </button>
          ))}
        </div>

        <div className="pt-5 md:pl-6 md:min-h-[21rem]">
          {panel(0, <>
            <Row title="Duplicate" about="Places a copy right after this clip, on the same line."><button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onDuplicate(); onClose(); }}>Duplicate</button></Row>
            <Row title="Normalise volume" about="Sets the volume so the loudest note sits just under full level."><button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onNormalise(); onClose(); }}>Normalise volume</button></Row>
            <Row title="Reverse" about="Adds a new track that plays this clip backwards."><button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onReverse(); onClose(); }}>Reverse</button></Row>
          </>)}

          {panel(1, <>
            {others.length > 0 && (
              <Row title="Move to another line" about="The clip takes that line’s name, volume and mixer settings.">
                <div className="flex gap-2 min-w-0">
                  <select id="track-target" aria-label="Move this clip to" className="field sm:!w-auto min-w-0 max-sm:flex-1" value={target} onChange={(event) => setTarget(event.target.value)}>
                    {others.map((lead) => <option key={lead.id} value={lead.id}>{number(lead)} {lead.name}</option>)}
                  </select>
                  <button type="button" className="btn btn-quiet" disabled={!target} onClick={() => { onMove(target); onClose(); }}>Move</button>
                </div>
              </Row>
            )}
            {mates > 1 && <Row title="A line of its own" about="The clip gets a new line with the same settings."><button type="button" className="btn btn-quiet" onClick={() => { onMove(null); onClose(); }}>Give it a line of its own</button></Row>}
            {others.length === 0 && mates === 1 && <p className="t-small text-muted py-4 border-t border-rule">This is the only line in the song, so there is nowhere to move the clip yet.</p>}
          </>)}

          {panel(2, <>
            <Row title="Draw it on the clip" about="Turn on Volume line in the toolbar, or press V. Click the clip to add a point, drag a point up or down, double-click a point to remove it." />
            <Row title="Add a point" about="Puts a point where the playhead is now."><button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { onVolumePoint(); onClose(); }}>Add a point at the playhead</button></Row>
            <Row title="Clear" about={track.envelope?.length ? `Removes all ${track.envelope.length} point${track.envelope.length === 1 ? "" : "s"} from this clip.` : "This clip has no volume line yet."}><button type="button" className="btn btn-quiet" disabled={!track.envelope?.length} onClick={() => { onClearVolume(); onClose(); }}>Clear the volume line</button></Row>
          </>)}

          {panel(3, <>
            <Row title="Speed" about="Slower or faster. The notes stay the same.">
              <div className="flex gap-2 min-w-0">
                <select id="track-speed-amount" aria-label="Speed" className="field sm:!w-auto min-w-0 max-sm:flex-1" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                  {SPEEDS.map((value) => <option key={value} value={value}>{Math.round(value * 100)}%{value < 1 ? " (slower)" : " (faster)"}</option>)}
                </select>
                <button type="button" className="btn btn-quiet" disabled={!ready || cleanBusy} onClick={() => onCleanUp("speed", speed)}>{cleaning === "speed" ? "Changing…" : "Change"}</button>
              </div>
            </Row>
            <Row title="Pitch" about="Higher or lower. The length stays the same.">
              <div className="flex gap-2 min-w-0">
                <select id="track-pitch-amount" aria-label="Pitch" className="field sm:!w-auto min-w-0 max-sm:flex-1" value={pitch} onChange={(event) => setPitch(Number(event.target.value))}>
                  {PITCHES.map((value) => <option key={value} value={value}>{semitones(value)}{Math.abs(value) === 12 ? " (an octave)" : ""}</option>)}
                </select>
                <button type="button" className="btn btn-quiet" disabled={!ready || cleanBusy} onClick={() => onCleanUp("pitch", pitch)}>{cleaning === "pitch" ? "Changing…" : "Change"}</button>
              </div>
            </Row>
            <p className="t-small text-muted py-4 border-t border-rule">Large changes sound less natural.</p>
            {working}
          </>)}

          {panel(4, <>
            {CLEANERS.map((task) => (
              <Row key={task} title={CLEAN_UP[task].action} about={CLEAN_ABOUT[task] ?? ""}>
                <button type="button" className="btn btn-quiet" disabled={!ready || cleanBusy} onClick={() => onCleanUp(task)}>{cleaning === task ? CLEAN_UP[task].busy : CLEAN_UP[task].action}</button>
              </Row>
            ))}
            {working}
          </>)}

          {panel(5, confirming ? (
            <div className="py-4 border-t border-rule">
              <p>Delete “{track.name}” for every member? This cannot be undone.</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <button type="button" className="btn btn-danger" disabled={deleting} onClick={remove}>{deleting ? "Deleting…" : "Yes, delete it"}</button>
                <button type="button" className="btn btn-quiet" disabled={deleting} onClick={() => setConfirming(false)}>Keep it</button>
              </div>
              {deleteError && <p role="alert" className="error">{deleteError}</p>}
            </div>
          ) : (
            <Row title={mates > 1 ? "Delete this clip" : "Delete this track"} about="It is removed for every member. You are asked once more before it happens.">
              <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>{mates > 1 ? "Delete clip" : "Delete track"}</button>
            </Row>
          ))}
        </div>
      </div>
    </div>
  );
}

// The window that opens from a track's "more" button
export function TrackDialog({ track, onClose, ...rest }: { track: Track | null } & Omit<React.ComponentProps<typeof TrackForm>, "track">) {
  return (
    <Dialog open={!!track} onClose={onClose} title="Track" width="46rem">
      {track && <TrackForm key={track.id} track={track} onClose={onClose} {...rest} />}
    </Dialog>
  );
}
