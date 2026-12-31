"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiJson } from "@/lib/api";
import { GENRES, errorText, type Person } from "@/lib/community";
import type { Member } from "@/components/studio/types";
import { PUBLISH_LIMIT } from "@/components/studio/audio";
import { Dialog } from "@/components/studio/Dialog";

type Step = "form" | "mixing" | "sending" | "done";

interface PublishProps {
  projectId: string;
  members: Member[];
  me: string;
  songTitle: string;
  mix: () => Promise<Blob>;
  onClose: () => void;
}

// One member's line in the credits. A member with no profile has no page to link to, so cannot be credited.
interface CreditRow {
  userId: string;
  name: string;
  role: string;
  on: boolean;
  hasProfile: boolean;
}

// The members of the song, each with the first skill from their profile as a starting role
function useCreditRows(members: Member[], me: string) {
  const [rows, setRows] = useState<CreditRow[] | null>(null);
  useEffect(() => {
    let current = true;
    const ids = [...new Set(members.map((member) => member.userId))].sort((a, b) => Number(b === me) - Number(a === me));
    Promise.all(ids.map((userId) => apiJson<Person>(`/community/people/${userId}`).then(
      (person): CreditRow => ({ userId, name: person.displayName, role: person.instruments[0] ?? "", on: true, hasProfile: true }),
      (): CreditRow => ({ userId, name: "A member with no profile yet", role: "", on: false, hasProfile: false })
    ))).then((loaded) => current && setRows(loaded));
    return () => { current = false; };
  }, [members, me]);
  const change = (userId: string, update: Partial<CreditRow>) => setRows((all) => all && all.map((row) => (row.userId === userId ? { ...row, ...update } : row)));
  return { rows, change };
}

// The form inside the publish window: mixes the song, then adds it to the published songs
function PublishForm({ projectId, members, me, songTitle, mix, onClose }: PublishProps) {
  const { rows, change } = useCreditRows(members, me);
  const [title, setTitle] = useState(songTitle);
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [titleError, setTitleError] = useState("");
  const [error, setError] = useState("");
  const [songId, setSongId] = useState("");
  const busy = step === "mixing" || step === "sending";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setTitleError("Give the song a title.");
    setError("");
    try {
      setStep("mixing");
      const audio = await mix();
      if (audio.size > PUBLISH_LIMIT) throw new Error("This mix is too long to publish. The file must be under 100 MB.");
      setStep("sending");
      const form = new FormData();
      form.append("file", new File([audio], "mix.wav", { type: "audio/wav" }));
      form.append("title", title.trim());
      form.append("description", description.trim());
      form.append("genre", genre);
      form.append("projectId", projectId);
      form.append("credits", JSON.stringify((rows ?? []).filter((row) => row.on && row.hasProfile).map((row) => ({ userId: row.userId, role: row.role.trim() }))));
      setSongId((await apiJson<{ id: string }>("/community/songs", "POST", form)).id);
      setStep("done");
    } catch (problem) {
      setError(errorText(problem));
      setStep("form");
    }
  };

  if (step === "done") {
    return (
      <div>
        <p role="status" className="t-lead">Published.</p>
        <p className="text-muted mt-2">“{title.trim()}” is now in the published songs, and has a page you can send to anyone.</p>
        <div className="flex flex-wrap gap-2 mt-6">
          <Link href={`/songs/${songId}`} className="btn">Open the song&apos;s page</Link>
          <Link href="/community/songs" className="btn btn-quiet">See published songs</Link>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Back to the studio</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <p className="text-muted">This mixes every track as it sounds now and adds the song to the published songs. It gets its own page, which anyone with the link can open and listen to. You publish it, and every musician you credit is named on it.</p>
      <div>
        <label htmlFor="publish-title" className="label">Title</label>
        <input id="publish-title" className="field" value={title} maxLength={100} disabled={busy} aria-invalid={!!titleError} aria-describedby={titleError ? "publish-title-error" : undefined} onChange={(event) => { setTitle(event.target.value); setTitleError(""); }} />
        {titleError && <p id="publish-title-error" role="alert" className="error">{titleError}</p>}
      </div>
      <div>
        <label htmlFor="publish-description" className="label">Description <span className="font-normal text-muted">(optional)</span></label>
        <textarea id="publish-description" className="field" rows={3} value={description} maxLength={1000} disabled={busy} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <div>
        <label htmlFor="publish-genre" className="label">Genre <span className="font-normal text-muted">(optional)</span></label>
        <select id="publish-genre" className="field" value={genre} disabled={busy} onChange={(event) => setGenre(event.target.value)}>
          <option value="">No genre</option>
          {GENRES.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      <fieldset disabled={busy}>
        <legend className="label">Credits</legend>
        <p className="hint !mt-0">Who played on this song, and what they did. Each person is told, and the song appears on their page.</p>
        {!rows ? <p className="text-muted mt-3" role="status">Loading the members…</p> : (
          <ul className="mt-3 border-t border-rule">
            {rows.map((row) => (
              <li key={row.userId} className="py-3 border-b border-rule flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <label className="flex items-center gap-3 min-h-11 sm:w-1/2 min-w-0">
                  <input type="checkbox" className="w-4 h-4 accent-ink shrink-0" checked={row.on} disabled={!row.hasProfile} onChange={(event) => change(row.userId, { on: event.target.checked })} />
                  <span className={`break-words min-w-0 ${row.hasProfile ? "" : "text-muted"}`}>{row.name}{row.userId === me && row.hasProfile && <span className="text-muted"> (you)</span>}</span>
                </label>
                {row.hasProfile && (
                  <input className="field sm:w-1/2" aria-label={`What ${row.userId === me ? "you" : row.name} did on this song`} placeholder="Vocals, guitar, mixing…" value={row.role} maxLength={40} disabled={!row.on} onChange={(event) => change(row.userId, { role: event.target.value })} />
                )}
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="error">
          {error}
          {error.includes("profile") && <> <Link href="/community/profile" className="link">Go to your profile</Link></>}
        </p>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" className="btn" disabled={busy || !rows}>{step === "mixing" ? "Mixing the song…" : step === "sending" ? "Publishing…" : "Publish"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

// The window for publishing the finished song to the community
export function PublishDialog({ open, ...form }: PublishProps & { open: boolean }) {
  return (
    <Dialog open={open} onClose={form.onClose} title="Publish the song">
      {open && <PublishForm {...form} />}
    </Dialog>
  );
}
