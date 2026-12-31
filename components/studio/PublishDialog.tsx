"use client";

import { useState } from "react";
import Link from "next/link";
import { apiJson } from "@/lib/api";
import { GENRES, errorText } from "@/lib/community";
import { PUBLISH_LIMIT } from "@/components/studio/audio";
import { Dialog } from "@/components/studio/Dialog";

type Step = "form" | "mixing" | "sending" | "done";

// The form inside the publish window: mixes the song, then adds it to the published songs
function PublishForm({ songTitle, mix, onClose }: { songTitle: string; mix: () => Promise<Blob>; onClose: () => void }) {
  const [title, setTitle] = useState(songTitle);
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [titleError, setTitleError] = useState("");
  const [error, setError] = useState("");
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
      await apiJson("/community/songs", "POST", form);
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
        <p className="text-muted mt-2">“{title.trim()}” is now in the published songs.</p>
        <div className="flex flex-wrap gap-2 mt-6">
          <Link href="/community/songs" className="btn">See published songs</Link>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Back to the studio</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <p className="text-muted">This mixes every track as it sounds now and adds the song to the published songs, for every member of CollabMusic to hear. It is published under your name.</p>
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
      {error && (
        <p role="alert" className="error">
          {error}
          {error.includes("profile") && <> <Link href="/community/profile" className="link">Go to your profile</Link></>}
        </p>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" className="btn" disabled={busy}>{step === "mixing" ? "Mixing the song…" : step === "sending" ? "Publishing…" : "Publish"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

// The window for publishing the finished song to the community
export function PublishDialog({ open, songTitle, mix, onClose }: { open: boolean; songTitle: string; mix: () => Promise<Blob>; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Publish the song">
      {open && <PublishForm songTitle={songTitle} mix={mix} onClose={onClose} />}
    </Dialog>
  );
}
