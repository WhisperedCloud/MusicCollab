"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Empty, ErrorNote, Loading } from "@/components/ui";
import { errorText } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { usePlayer } from "@/lib/player";
import { cleanUp, encodeWav, peakOf, renderMix, reversed, type CleanUpTask } from "@/components/studio/audio";
import { useSolo, useStudioAudio } from "@/components/studio/engine";
import { MembersDialog } from "@/components/studio/MembersDialog";
import { MixPanel } from "@/components/studio/MixPanel";
import { PublishDialog } from "@/components/studio/PublishDialog";
import { SidePanel, type PanelTab } from "@/components/studio/SidePanel";
import { SongDialog } from "@/components/studio/SongDialog";
import { StudioHeader } from "@/components/studio/StudioHeader";
import { Timeline } from "@/components/studio/Timeline";
import { Toolbar } from "@/components/studio/Toolbar";
import { InstrumentDialog } from "@/components/studio/InstrumentDialog";
import { CLEAN_UP, TrackDialog } from "@/components/studio/TrackDialog";
import { Transport } from "@/components/studio/Transport";
import { TunerDialog } from "@/components/studio/TunerDialog";
import { FLAT, OWN_KEYS, PPS, ZOOMS, clipSpan, gridOf, laneOf, lanesOf, levelAt, round2, snapStep, songLength, type MixKey, type Snap, type Track, type TrackUpdate, type VolumePoint } from "@/components/studio/types";
import { useProject } from "@/components/studio/useProject";
import { recordingName, useRecorder } from "@/components/studio/useRecorder";

// From this width the mixer, comments and chat sit beside the sheet. Below it they open over the screen.
const WIDE = "(min-width: 1024px)";
const watchWide = (onChange: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// One change that can be taken back and done again
type Step = { key: string; at: number; undo: () => void | Promise<void>; redo: () => void | Promise<void> };

// The sound settings a copy of a track keeps, and that every clip of one line shares
const soundOf = (track: Track): TrackUpdate => ({ volume: track.volume, isMuted: track.isMuted, ...Object.fromEntries((Object.keys(FLAT) as MixKey[]).map((key) => [key, track[key]])) });

// The studio for one song: a working track sheet with editing tools above it, a transport under it,
// and the mixer, comments and chat beside it
export default function Studio({ id }: { id: string }) {
  const { user } = useAuth();
  const project = useProject(id);
  const { tracks, updateTrack, addTrack, splitTrack, cloneTrack, removeTrack } = project;
  const bpm = project.project?.bpm ?? 120;
  const timeSignature = project.project?.timeSignature ?? "4/4";
  const grid = useMemo(() => gridOf(bpm, timeSignature), [bpm, timeSignature]);
  const { engine, audio } = useStudioAudio(tracks, grid);
  const solo = useSolo(engine);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tunerOpen, setTunerOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<PanelTab>("mix");
  const [seenChat, setSeenChat] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [counting, setCounting] = useState(false);
  const [recordingFrom, setRecordingFrom] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [cleaning, setCleaning] = useState<{ trackId: string; task: CleanUpTask } | null>(null);
  const [instrumentOpen, setInstrumentOpen] = useState(false);
  // While this is on, clicking and dragging on a clip draws its volume line and does not move the clip
  const [drawing, setDrawing] = useState(false);
  const [cleanError, setCleanError] = useState("");
  const [note, setNote] = useState("");
  const [pps, setPps] = useState(PPS);
  const [snap, setSnap] = useState<Snap>("off");
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const filePicker = useRef<HTMLInputElement>(null);
  const history = useRef<{ done: Step[]; undone: Step[] }>({ done: [], undone: [] });
  const latest = useRef(tracks);
  useEffect(() => { latest.current = tracks; }, [tracks]);
  // How much of a recording is from before the song started to play: the count-in and the delay of the speakers
  const lead = useRef(0);

  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  const chatInView = tab === "chat" && (wide || panelOpen);
  // Messages that were already there when the song opened are not new
  const unread = chatInView ? 0 : Math.max(0, project.messages.length - (seenChat ?? project.savedChat));
  const markChatSeen = () => setSeenChat(project.messages.length);

  const length = songLength(tracks, (url) => { const file = audio[url]; return file?.status === "ready" ? file.duration : undefined; });
  const loadingAudio = tracks.some((track) => !audio[track.url]);
  const comments = useMemo(() => [...project.comments].sort((a, b) => a.timestamp - b.timestamp), [project.comments]);
  const step = snapStep(snap, grid);

  // A published song may be playing in the bar at the bottom of the site. The studio has its own sound.
  useEffect(() => { usePlayer.getState().close(); }, []);

  const remember = useCallback((entry: Step) => {
    const { done } = history.current;
    done.push(entry);
    if (done.length > 100) done.shift();
    history.current.undone = [];
    setSteps({ undo: done.length, redo: 0 });
  }, []);

  // Every change to a track goes through here, so that it can be undone. A slider that is being dragged counts as one change.
  const change = useCallback((trackId: string, updates: TrackUpdate) => {
    const track = latest.current.find((t) => t.id === trackId);
    if (!track) return;
    const keys = Object.keys(updates) as (keyof TrackUpdate)[];
    // The name, the volume and the mixer belong to the line, so the other clips on it change too
    const shared = Object.fromEntries(keys.filter((key) => !OWN_KEYS.has(key)).map((key) => [key, updates[key]])) as TrackUpdate;
    const mates = Object.keys(shared).length ? latest.current.filter((t) => t.id !== trackId && laneOf(t) === laneOf(track)) : [];
    const after = [{ id: trackId, updates }, ...mates.map((mate) => ({ id: mate.id, updates: shared }))];
    const before = [track, ...mates].map((t, i) => ({ id: t.id, updates: Object.fromEntries(Object.keys(after[i].updates).map((key) => [key, t[key as keyof Track]])) as TrackUpdate }));
    const apply = (list: { id: string; updates: TrackUpdate }[]) => { for (const item of list) if (latest.current.some((t) => t.id === item.id)) updateTrack(item.id, item.updates); };
    const key = `${trackId}:${keys.sort().join()}`;
    const now = Date.now();
    const last = history.current.done.at(-1);
    if (last && last.key === key && now - last.at < 900 && !history.current.undone.length) {
      last.at = now;
      last.redo = () => apply(after);
    } else {
      remember({ key, at: now, undo: () => apply(before), redo: () => apply(after) });
    }
    apply(after);
  }, [updateTrack, remember]);

  const travel = useCallback(async (direction: "undo" | "redo") => {
    const { done, undone } = history.current;
    const entry = direction === "undo" ? done.pop() : undone.pop();
    if (!entry) return;
    (direction === "undo" ? undone : done).push(entry);
    setSteps({ undo: done.length, redo: undone.length });
    try {
      await entry[direction]();
    } catch (problem) {
      setNote(`That could not be ${direction === "undo" ? "undone" : "done again"}. ${errorText(problem)}`);
    }
  }, []);

  const toggleSolo = useCallback((trackId: string) => {
    const next = new Set(engine.getSolo());
    const track = latest.current.find((t) => t.id === trackId);
    // A whole line plays alone, with every clip on it
    const line = track ? latest.current.filter((t) => laneOf(t) === laneOf(track)).map((t) => t.id) : [trackId];
    const on = next.has(trackId);
    for (const id of line) { if (on) next.delete(id); else next.add(id); }
    engine.setSolo(next);
  }, [engine]);

  const saveRecording = useCallback(async (recording: Blob) => {
    engine.pause();
    const from = recordingFrom ?? 0;
    setRecordingFrom(null);
    if (!recording.size) return setNote("Nothing was recorded. Try again.");
    setSaving(true);
    try {
      const track = await addTrack(new File([recording], recordingName(recording.type), { type: recording.type }), "New recording", { offset: round2(from), trimStart: round2(lead.current) });
      setSelectedId(track.id);
    } catch (problem) {
      setNote(`The recording was not saved. ${errorText(problem)}`);
    } finally {
      setSaving(false);
    }
  }, [engine, recordingFrom, addTrack]);

  const recorder = useRecorder(saveRecording);
  const recording = saving ? "saving" : counting ? "counting" : recorder.state;

  // Recording starts at the playhead and plays the song along, so a part can be recorded over the others.
  // With the click on, one bar is counted in first.
  const toggleRecording = async () => {
    if (recorder.state === "recording") return recorder.stop();
    setNote("");
    engine.pause();
    if (!(await recorder.start())) return;
    const started = performance.now();
    if (engine.getClick()) {
      setCounting(true);
      await engine.countIn();
      setCounting(false);
    }
    await engine.play(true);
    lead.current = (performance.now() - started) / 1000 + engine.latency();
    setRecordingFrom(engine.getTime());
  };

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNote("");
    setUploading(true);
    try {
      const track = await addTrack(file, file.name.replace(/\.[^.]+$/, "") || "New track");
      setSelectedId(track.id);
    } catch (problem) {
      setNote(`The file was not uploaded. ${errorText(problem)}`);
    } finally {
      setUploading(false);
    }
  };

  const selected = tracks.find((t) => t.id === selectedId);

  const split = async () => {
    const track = selected;
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer) return;
    const span = clipSpan(track, buffer.duration);
    const cut = round2(span.start + engine.getTime() - track.offset);
    if (cut <= span.start + 0.1 || cut >= span.end - 0.1) return setNote("Move the playhead onto the selected clip, then split it.");
    setNote("");
    try {
      let second = await splitTrack(track, cut, span.end);
      remember({
        key: "", at: 0,
        undo: async () => { await removeTrack(second.id); updateTrack(track.id, { trimEnd: track.trimEnd, fadeOut: track.fadeOut }); },
        redo: async () => { second = await splitTrack(track, cut, span.end); },
      });
    } catch (problem) {
      setNote(`The clip was not split. ${errorText(problem)}`);
    }
  };

  const duplicate = async (trackId = selectedId) => {
    const track = tracks.find((t) => t.id === trackId);
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer) return;
    // The copy goes on the same line, right after the clip. A clip that was alone on its line gets a key the two can share.
    const lane = track.lane ?? crypto.randomUUID();
    const place = { lane, offset: round2(track.offset + clipSpan(track, buffer.duration).length) };
    setNote("");
    try {
      if (!track.lane) updateTrack(track.id, { lane });
      let copy = await cloneTrack(track, place);
      setSelectedId(copy.id);
      remember({ key: "", at: 0, undo: () => removeTrack(copy.id), redo: async () => { copy = await cloneTrack(track, place); } });
    } catch (problem) {
      setNote(`The clip was not copied. ${errorText(problem)}`);
    }
  };

  // Sets the volume so that the loudest note of the clip sits one decibel under full level
  const normalise = (trackId: string) => {
    const track = tracks.find((t) => t.id === trackId);
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer) return;
    const span = clipSpan(track, buffer.duration);
    const peak = peakOf(buffer, span.start, span.end);
    if (peak < 0.001) return setNote("This clip is silent, so there is nothing to normalise.");
    setNote("");
    change(track.id, { volume: round2(Math.min(1.5, 0.89 / peak)) });
  };

  // The clip played backwards comes back as a new track, placed and mixed like the one it came from
  const reverse = async (trackId: string) => {
    const track = tracks.find((t) => t.id === trackId);
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer) return;
    const span = clipSpan(track, buffer.duration);
    setNote("");
    setUploading(true);
    try {
      const file = new File([encodeWav(reversed(buffer, span.start, span.end))], "reversed.wav", { type: "audio/wav" });
      const made = await addTrack(file, `${track.name} (reversed)`.slice(0, 80), { offset: track.offset, ...soundOf(track) });
      setSelectedId(made.id);
    } catch (problem) {
      setNote(`The clip was not reversed. ${errorText(problem)}`);
    } finally {
      setUploading(false);
    }
  };

  // The cleaned audio comes back as a new track, placed and trimmed like the one it came from
  const runCleanUp = async (trackId: string, task: CleanUpTask, amount = 0) => {
    const track = tracks.find((t) => t.id === trackId);
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer || cleaning) return;
    setCleaning({ trackId, task });
    setCleanError("");
    try {
      const cleaned = await cleanUp(buffer, task, amount);
      // A faster or slower copy is shorter or longer, so its trims and its volume line move with it
      const scale = task === "speed" ? 1 / amount : 1;
      const made = await addTrack(new File([cleaned], "cleaned.wav", { type: "audio/wav" }), `${track.name} (${CLEAN_UP[task].suffix(amount)})`.slice(0, 80), {
        offset: track.offset, trimStart: round2(track.trimStart * scale), trimEnd: track.trimEnd === null ? null : round2(track.trimEnd * scale),
        envelope: track.envelope && track.envelope.map(([second, level]): VolumePoint => [round2(second * scale), level]), ...soundOf(track),
      });
      setSelectedId(made.id);
    } catch (problem) {
      setCleanError(errorText(problem));
    } finally {
      setCleaning(null);
    }
  };

  // Puts a clip on another line, or on a line of its own. On another line it takes that line's name and sound.
  const moveToLine = (trackId: string, leadId: string | null) => {
    const track = tracks.find((t) => t.id === trackId);
    const lead = leadId ? tracks.find((t) => t.id === leadId) : null;
    if (!track || (leadId && !lead)) return;
    const lane = lead ? lead.lane ?? crypto.randomUUID() : null;
    const before: TrackUpdate = { lane: track.lane, name: track.name, ...soundOf(track) };
    const after: TrackUpdate = lead ? { lane, name: lead.name, ...soundOf(lead) } : { lane: null };
    const exists = () => latest.current.some((t) => t.id === trackId);
    setNote("");
    if (lead && !lead.lane) updateTrack(lead.id, { lane });
    updateTrack(trackId, after);
    remember({ key: "", at: 0, undo: () => { if (exists()) updateTrack(trackId, before); }, redo: () => { if (exists()) updateTrack(trackId, after); } });
  };

  // Adds a point to a clip's volume line where the playhead is, at the level the line has there
  const addVolumePoint = (trackId: string) => {
    const track = tracks.find((t) => t.id === trackId);
    const buffer = track && engine.getBuffer(track.url);
    if (!track || !buffer) return;
    const span = clipSpan(track, buffer.duration);
    const second = round2(span.start + engine.getTime() - track.offset);
    if (second < span.start || second > span.end) return setNote("Move the playhead onto the clip, then add a volume point.");
    setNote("");
    const points = [...(track.envelope ?? []).filter(([t]) => Math.abs(t - second) > 0.01), [second, round2(levelAt(track.envelope, second))] as VolumePoint].sort((a, b) => a[0] - b[0]);
    if (points.length > 64) return setNote("A volume line can have up to 64 points.");
    change(track.id, { envelope: points });
    setDrawing(true);
  };

  // An instrument take arrives as finished audio, and is placed where the take began
  const saveTake = async (take: Blob, name: string, from: number) => {
    setNote("");
    setUploading(true);
    try {
      const track = await addTrack(new File([take], "instrument.wav", { type: "audio/wav" }), name, { offset: round2(Math.max(0, from)) });
      setSelectedId(track.id);
    } catch (problem) {
      setNote(`The take was not saved. ${errorText(problem)}`);
    } finally {
      setUploading(false);
    }
  };

  // The loop repeats the selected clip, or the whole song when no clip is selected. Dragging along the ruler chooses any other stretch.
  const toggleLoop = () => {
    if (engine.getLoop()) return engine.setLoop(null);
    const buffer = selected && engine.getBuffer(selected.url);
    if (selected && buffer) return engine.setLoop({ start: selected.offset, end: selected.offset + clipSpan(selected, buffer.duration).length });
    if (!length) return setNote("Add a track first, then loop it.");
    engine.setLoop({ start: 0, end: length });
  };

  const mix = useCallback(async () => encodeWav(await renderMix(tracks, engine.getBuffer, grid.beat)), [tracks, engine, grid]);

  const download = async () => {
    setNote("");
    setDownloading(true);
    try {
      const url = URL.createObjectURL(await mix());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${project.project?.title || "Mix"}.wav`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (problem) {
      setNote(`The mix was not made. ${errorText(problem)}`);
    } finally {
      setDownloading(false);
    }
  };

  // The keyboard shortcuts. They rest while the visitor is typing, using a control, or has a window open.
  const busyRecording = recording !== "idle";
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      if (event.repeat || busyRecording || document.querySelector("dialog[open]")) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input:not([type='range']), textarea, select, [contenteditable='true']")) return;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const zoom = ZOOMS.indexOf(pps);
      let handled = true;
      if (command && key === "z") void travel(event.shiftKey ? "redo" : "undo");
      else if (command && key === "y") void travel("redo");
      else if (command && key === "d") void duplicate();
      else if (command || event.altKey) handled = false;
      else if (event.code === "Space") { if (target?.closest("button, a")) return; engine.toggle(); }
      else if (key === "home") engine.seek(0);
      else if (key === "s") void split();
      else if (key === "m" && selected) change(selected.id, { isMuted: !selected.isMuted });
      else if (key === "l") toggleLoop();
      else if (key === "k") engine.setClick(!engine.getClick());
      else if (key === "v") setDrawing((on) => !on);
      else if ((key === "+" || key === "=") && zoom < ZOOMS.length - 1) setPps(ZOOMS[zoom + 1]);
      else if (key === "-" && zoom > 0) setPps(ZOOMS[zoom - 1]);
      else handled = false;
      if (handled) event.preventDefault();
    };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openTrack = useCallback((trackId: string) => { setCleanError(""); setEditingId(trackId); }, []);
  const statusOf = useCallback((trackId: string) => (cleaning?.trackId === trackId ? CLEAN_UP[cleaning.task].busy : undefined), [cleaning]);
  const lines = useMemo(() => lanesOf(tracks), [tracks]);
  const leads = useMemo(() => lines.map((line) => line[0]), [lines]);

  if (project.loadError) {
    return (
      <main id="content" className="page py-16 max-w-[40rem]">
        <ErrorNote message={project.loadError === "Not found" ? "This song was not found, or you are not a member of it." : project.loadError} retry={project.reload} />
        <p className="mt-6"><Link href="/dashboard" className="link">Back to your songs</Link></p>
      </main>
    );
  }
  if (!project.project || !user) return <main id="content" className="page"><Loading /></main>;

  const { title, ownerId } = project.project;
  const editing = tracks.find((track) => track.id === editingId) ?? null;
  const problem = note || recorder.error || cleanError || project.saveError;
  // Room after the last clip, and much more while recording, so the playhead never runs off the sheet
  const seconds = Math.max(90, Math.ceil(length) + 30) + (recordingFrom !== null ? 600 : 0);

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-paper">
      <title>{`${title} · CollabMusic`}</title>
      <StudioHeader
        projectId={id} title={title} bpm={bpm} timeSignature={timeSignature} live={project.live} memberCount={project.members.length}
        unread={unread} canMix={tracks.length > 0 && !loadingAudio} downloading={downloading}
        onSettings={() => setSettingsOpen(true)} onTuner={() => { engine.pause(); setTunerOpen(true); }}
        onMembers={() => setMembersOpen(true)} onDownload={download} onPublish={() => { engine.pause(); setPublishOpen(true); }}
        onPanel={() => setPanelOpen(true)}
      />

      <div className="flex-1 min-h-0 flex">
        <main id="content" className="flex-1 min-w-0 flex flex-col">
          <Toolbar
            engine={engine} canUndo={steps.undo > 0} canRedo={steps.redo > 0} hasSelection={!!selected} snap={snap} pps={pps} drawing={drawing} onDraw={() => setDrawing(!drawing)}
            onUndo={() => void travel("undo")} onRedo={() => void travel("redo")} onSplit={split} onDuplicate={() => void duplicate()}
            onSnap={setSnap} onZoom={setPps} onLoop={toggleLoop}
          />
          {problem && (
            <div className="shrink-0 p-3 border-b border-rule">
              <p role="alert" className="border border-record bg-record-soft text-record px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <span>{problem}</span>
                {note || recorder.error || cleanError
                  ? <button type="button" className="link font-medium" onClick={() => { setNote(""); setCleanError(""); recorder.clearError(); }}>Dismiss</button>
                  : <button type="button" className="link font-medium" onClick={project.reload}>Reload the song</button>}
              </p>
            </div>
          )}
          <Timeline
            engine={engine} lines={lines} audio={audio} drawing={drawing} comments={comments} seconds={seconds} pps={pps} step={step} grid={grid} selectedId={selectedId} solo={solo} statusOf={statusOf}
            recordingFrom={recordingFrom} pending={saving ? "Saving the recording…" : uploading ? "Adding the track…" : ""}
            onSelect={setSelectedId} onChange={change} onSolo={toggleSolo} onEdit={openTrack}
            empty={
              <Empty title="No parts yet. Upload audio, record one, or play an instrument.">
                <button type="button" className="btn" onClick={() => filePicker.current?.click()}>Upload audio</button>
                <button type="button" className="btn btn-quiet" onClick={toggleRecording}>Record</button>
                <button type="button" className="btn btn-quiet" onClick={() => { engine.pause(); setInstrumentOpen(true); }}>Instrument</button>
              </Empty>
            }
          />
        </main>
        <SidePanel
          open={panelOpen} tab={tab} unread={unread} engine={engine} comments={comments} messages={project.messages} me={user.id} live={project.live} nameOf={project.nameOf}
          mixer={<MixPanel engine={engine} tracks={tracks} leads={leads} selectedId={selectedId} onSelect={setSelectedId} onChange={change} onSolo={toggleSolo} />}
          onTab={(next) => { markChatSeen(); setTab(next); }} onClose={() => { markChatSeen(); setPanelOpen(false); }}
          onComment={project.addComment} onChat={project.sendChat}
        />
      </div>

      <Transport engine={engine} length={length} grid={grid} recording={recording} uploading={uploading} onRecord={toggleRecording} onUpload={() => filePicker.current?.click()} onInstrument={() => { engine.pause(); setInstrumentOpen(true); }} />
      <input ref={filePicker} type="file" accept="audio/*" className="sr-only" tabIndex={-1} aria-hidden onChange={upload} />

      <TrackDialog
        track={editing} ready={!!editing && audio[editing.url]?.status === "ready"} cleaning={editing && cleaning?.trackId === editing.id ? cleaning.task : null} cleanBusy={cleaning !== null}
        cleanError={cleanError} onClose={() => setEditingId(null)}
        leads={leads} mates={editing ? tracks.filter((t) => laneOf(t) === laneOf(editing)).length : 1}
        onMove={(leadId) => editing && moveToLine(editing.id, leadId)}
        onVolumePoint={() => editing && addVolumePoint(editing.id)}
        onClearVolume={() => editing && change(editing.id, { envelope: null })}
        onRename={(name) => editing && change(editing.id, { name })}
        onDuplicate={() => editing && void duplicate(editing.id)}
        onNormalise={() => editing && normalise(editing.id)}
        onReverse={() => editing && void reverse(editing.id)}
        onCleanUp={(task, amount) => { if (editing) void runCleanUp(editing.id, task, amount); }}
        onDelete={async () => { if (editing) await removeTrack(editing.id); }}
      />
      <SongDialog open={settingsOpen} song={{ title, bpm, timeSignature }} onSave={project.updateProject} onClose={() => setSettingsOpen(false)} />
      <InstrumentDialog open={instrumentOpen} engine={engine} grid={grid} onSave={saveTake} onClose={() => setInstrumentOpen(false)} />
      <TunerDialog open={tunerOpen} onClose={() => setTunerOpen(false)} />
      <MembersDialog open={membersOpen} members={project.members} ownerId={ownerId} me={user.id} nameOf={project.nameOf} onInvite={project.invite} onClose={() => setMembersOpen(false)} />
      <PublishDialog open={publishOpen} projectId={project.project.id} members={project.members} me={user.id} songTitle={title} mix={mix} onClose={() => setPublishOpen(false)} />
    </div>
  );
}
