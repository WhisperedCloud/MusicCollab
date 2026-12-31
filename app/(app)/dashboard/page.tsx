"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Dialog } from "@/components/studio/Dialog";
import { Cover, Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { errorText } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { shortDate } from "@/lib/format";

interface ProjectRow {
  id: string;
  title: string;
  bpm: number;
  ownerId: string;
  updatedAt: string;
}

const SLOWEST = 40;
const FASTEST = 240;

// The form for a new song: a title and a tempo. Creating it opens its studio.
function StartForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [tempo, setTempo] = useState("120");
  const [errors, setErrors] = useState<{ title?: string; tempo?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const bpm = Number(tempo);
    const problems = {
      title: title.trim() ? undefined : "Give the song a title.",
      tempo: Number.isInteger(bpm) && bpm >= SLOWEST && bpm <= FASTEST ? undefined : `Enter a tempo from ${SLOWEST} to ${FASTEST}.`,
    };
    setErrors(problems);
    if (problems.title || problems.tempo) return;
    setBusy(true);
    try {
      const project = await apiJson<ProjectRow>("/projects", "POST", { title: title.trim(), bpm });
      router.push(`/studio/${project.id}`);
    } catch (problem) {
      setErrors({ form: errorText(problem) });
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label htmlFor="song-title" className="label">Title</label>
        <input id="song-title" className="field" value={title} maxLength={100} autoComplete="off" autoFocus aria-invalid={!!errors.title} aria-describedby={errors.title ? "song-title-error" : undefined} onChange={(event) => setTitle(event.target.value)} />
        {errors.title && <p id="song-title-error" role="alert" className="error">{errors.title}</p>}
      </div>
      <div>
        <label htmlFor="song-tempo" className="label">Tempo</label>
        <input id="song-tempo" className="field font-mono num max-w-32" type="number" inputMode="numeric" min={SLOWEST} max={FASTEST} step={1} value={tempo} aria-invalid={!!errors.tempo} aria-describedby={errors.tempo ? "song-tempo-error" : "song-tempo-hint"} onChange={(event) => setTempo(event.target.value)} />
        {errors.tempo ? <p id="song-tempo-error" role="alert" className="error">{errors.tempo}</p> : <p id="song-tempo-hint" className="hint">Beats per minute. It cannot be changed later.</p>}
      </div>
      {errors.form && <p role="alert" className="error">{errors.form}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Starting…" : "Start the song"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

// The form for a song's new title
function RenameForm({ project, onSaved, onClose }: { project: ProjectRow; onSaved: (title: string) => void; onClose: () => void }) {
  const [title, setTitle] = useState(project.title);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError("Give the song a title.");
    setBusy(true);
    try {
      await apiJson(`/projects/${project.id}`, "PUT", { title: title.trim() });
      onSaved(title.trim());
    } catch (problem) {
      setError(errorText(problem));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="rename-title" className="label">Title</label>
      <input id="rename-title" className="field" value={title} maxLength={100} autoComplete="off" autoFocus aria-invalid={!!error} aria-describedby={error ? "rename-title-error" : undefined} onChange={(event) => { setTitle(event.target.value); setError(""); }} />
      {error && <p id="rename-title-error" role="alert" className="error">{error}</p>}
      <div className="flex flex-wrap gap-2 mt-6">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

// Asks once more before a song is deleted
function DeleteForm({ project, onDeleted, onClose }: { project: ProjectRow; onDeleted: () => void; onClose: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await apiJson(`/projects/${project.id}`, "DELETE");
      onDeleted();
    } catch (problem) {
      setError(errorText(problem));
      setBusy(false);
    }
  };

  return (
    <div>
      <p>Delete “{project.title}” for every member? Its tracks and comments are deleted with it. This cannot be undone.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="flex flex-wrap gap-2 mt-6">
        <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Yes, delete it"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Keep it</button>
      </div>
    </div>
  );
}

// Your songs: every project you own or are a member of, as the lines of one sheet
function Songs() {
  const router = useRouter();
  const { user } = useAuth();
  const askedToStart = useSearchParams().get("new") === "1";
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [starting, setStarting] = useState(false);
  const [renaming, setRenaming] = useState<ProjectRow | null>(null);
  const [deleting, setDeleting] = useState<ProjectRow | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let current = true;
    apiJson<ProjectRow[]>("/projects").then(
      (list) => { if (current) { setProjects([...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))); setError(""); } },
      (problem) => current && setError(errorText(problem))
    );
    return () => { current = false; };
  }, [version]);

  // The menu's "Start a song" arrives here as /dashboard?new=1. Closing the form clears it from the address.
  const closeStart = useCallback(() => {
    setStarting(false);
    if (askedToStart) router.replace("/dashboard");
  }, [askedToStart, router]);

  const start = <button type="button" className="btn" onClick={() => setStarting(true)}>Start a song</button>;

  return (
    <>
      <title>Your songs · CollabMusic</title>
      <PageHead title="Your songs" lead="Songs you started, and songs you are a member of.">{start}</PageHead>
      <p role="status" className={notice ? "mono text-muted mb-4" : "sr-only"}>{notice}</p>

      {error ? <ErrorNote message={error} retry={() => { setError(""); setVersion((v) => v + 1); }} />
        : !projects ? <Loading />
        : !projects.length ? <Empty title="No songs yet. Start one.">{start}</Empty>
        : (
          <ol className="sheet">
            {projects.map((project, i) => (
              <li key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 md:px-6 py-4 border-b border-rule last:border-b-0">
                <span className="mono num text-muted w-6 max-sm:hidden">{String(i + 1).padStart(2, "0")}</span>
                <Cover id={project.id} className="w-14 h-14 shrink-0" />
                <div className="min-w-0 flex-1 basis-40">
                  <Link href={`/studio/${project.id}`} className="block font-serif text-[1.3125rem] tracking-[-0.015em] leading-tight truncate hover:underline underline-offset-4">{project.title}</Link>
                  <p className="mono num text-muted mt-1.5">
                    {project.bpm} BPM · Updated {shortDate(project.updatedAt)}{project.ownerId !== user?.id && " · Shared with you"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
                  <Link href={`/studio/${project.id}`} className="btn btn-quiet btn-sm max-sm:!min-h-11" aria-label={`Open studio for ${project.title}`}>Open studio</Link>
                  <button type="button" className="btn btn-quiet btn-sm max-sm:!min-h-11" aria-label={`Rename ${project.title}`} onClick={() => setRenaming(project)}>Rename</button>
                  {project.ownerId === user?.id && <button type="button" className="btn btn-danger btn-sm max-sm:!min-h-11" aria-label={`Delete ${project.title}`} onClick={() => setDeleting(project)}>Delete</button>}
                </div>
              </li>
            ))}
          </ol>
        )}

      <Dialog open={starting || askedToStart} onClose={closeStart} title="Start a song">
        <StartForm onClose={closeStart} />
      </Dialog>
      <Dialog open={!!renaming} onClose={() => setRenaming(null)} title="Rename the song">
        {renaming && (
          <RenameForm
            key={renaming.id} project={renaming} onClose={() => setRenaming(null)}
            onSaved={(title) => {
              setProjects((list) => list && list.map((p) => (p.id === renaming.id ? { ...p, title } : p)));
              setRenaming(null);
              setNotice("Saved.");
            }}
          />
        )}
      </Dialog>
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete the song">
        {deleting && (
          <DeleteForm
            key={deleting.id} project={deleting} onClose={() => setDeleting(null)}
            onDeleted={() => {
              setProjects((list) => list && list.filter((p) => p.id !== deleting.id));
              setDeleting(null);
              setNotice("Deleted.");
            }}
          />
        )}
      </Dialog>
    </>
  );
}

// useSearchParams needs a Suspense boundary around it when the page is built ahead of time
export default function DashboardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Songs />
    </Suspense>
  );
}
