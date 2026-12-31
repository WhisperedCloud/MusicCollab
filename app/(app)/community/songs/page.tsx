"use client";

import { useState } from "react";
import { Dropdown } from "@/components/Dropdown";
import { SectionHead } from "@/components/people/SectionHead";
import { Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { SongCard } from "@/components/community/SongCard";
import { apiJson } from "@/lib/api";
import { GENRES, errorText, useCommunity, type Song } from "@/lib/community";

const AUDIO_TYPES = [".wav", ".mp3", ".m4a", ".aac", ".ogg", ".flac", ".webm"];
const MAX_BYTES = 100 * 1024 * 1024;

type Errors = Partial<Record<"file" | "title" | "form", string>>;

// The form to publish a song: an audio file with a title, a description and a genre
function PublishForm({ onPublished, onCancel }: { onPublished: () => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (!file) found.file = "Choose an audio file.";
    else if (!AUDIO_TYPES.some((type) => file.name.toLowerCase().endsWith(type))) found.file = "Choose a WAV, MP3, M4A, AAC, OGG, FLAC or WEBM file.";
    else if (file.size > MAX_BYTES) found.file = "Audio files can be up to 100 MB.";
    if (!title.trim()) found.title = "Enter a title.";
    setErrors(found);
    if (!file || Object.keys(found).length) return;

    const body = new FormData();
    body.append("title", title);
    body.append("description", description);
    body.append("genre", genre);
    body.append("file", file);
    setBusy(true);
    try {
      await apiJson("/community/songs", "POST", body);
      onPublished();
    } catch (e) {
      setErrors({ form: errorText(e) });
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="publish-title" className="sheet p-5 md:p-8 mb-10">
      <h2 id="publish-title" className="t-h3">Publish a song</h2>
      <p className="text-muted mt-2 max-w-[38rem]">A published song gets its own page, which anyone with the link can open and listen to.</p>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-5 max-w-[38rem]">
        <div>
          <label htmlFor="song-file" className="label">Audio file</label>
          <input id="song-file" type="file" autoFocus accept={AUDIO_TYPES.join(",")} className="field file:mr-3 file:font-medium file:underline file:underline-offset-4" aria-invalid={!!errors.file} aria-describedby={errors.file ? "song-file-error" : "song-file-hint"} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {errors.file ? <p id="song-file-error" role="alert" className="error">{errors.file}</p> : <p id="song-file-hint" className="hint">WAV, MP3, M4A, AAC, OGG, FLAC or WEBM. Up to 100 MB.</p>}
        </div>
        <div>
          <label htmlFor="song-title" className="label">Title</label>
          <input id="song-title" className="field" value={title} maxLength={100} aria-invalid={!!errors.title} aria-describedby={errors.title ? "song-title-error" : undefined} onChange={(e) => setTitle(e.target.value)} />
          {errors.title && <p id="song-title-error" role="alert" className="error">{errors.title}</p>}
        </div>
        <div>
          <label htmlFor="song-description" className="label">Description</label>
          <textarea id="song-description" rows={4} className="field" value={description} maxLength={1000} aria-describedby="song-description-hint" onChange={(e) => setDescription(e.target.value)} />
          <p id="song-description-hint" className="hint">You can leave this empty. Up to 1000 characters.</p>
        </div>
        <div>
          <label htmlFor="song-genre" className="label">Genre</label>
          <select id="song-genre" className="field" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">No genre</option>
            {GENRES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        {errors.form && <ErrorNote message={errors.form} />}
        <div className="flex flex-col sm:flex-row gap-2">
          <button type="submit" className="btn" disabled={busy}>{busy ? "Publishing…" : "Publish"}</button>
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </section>
  );
}

// The feed of published songs, newest first, with a filter for people I follow
export default function SongsPage() {
  const [from, setFrom] = useState("");
  const [genre, setGenre] = useState("");
  const following = !!from;
  const filtered = following || !!genre;
  const query = new URLSearchParams({ ...(following && { following: "1" }), ...(genre && { genre }) }).toString();
  const [formOpen, setFormOpen] = useState(false);
  const [note, setNote] = useState("");
  const { data, error, loading, reload } = useCommunity<Song[]>(`/songs${query ? `?${query}` : ""}`);

  return (
    <>
      <PageHead title="Published songs" lead="Finished songs from the community. Each one was made in the studio and published by its owner.">
        {!formOpen && <button type="button" className="btn max-sm:w-full" onClick={() => { setNote(""); setFormOpen(true); }}>Publish a song</button>}
      </PageHead>

      {formOpen && <PublishForm onCancel={() => setFormOpen(false)} onPublished={() => { setFormOpen(false); setNote("Published. Your song is in the list."); reload(); }} />}
      <p role="status" className={note ? "mb-8 px-4 py-3 border border-ink bg-sheet font-medium" : "sr-only"}>{note}</p>

      <SectionHead title={filtered ? "Matching songs" : "All songs"} lead="Newest first. Press play to listen, like a song, or open its comments.">
        <div className="grid grid-cols-2 gap-3 md:w-[26rem]">
          <Dropdown label="From" any="Everyone" options={["People I follow"]} value={from} onChange={setFrom} />
          <Dropdown label="Genre" any="Any genre" options={GENRES} value={genre} onChange={setGenre} />
        </div>
      </SectionHead>

      {loading ? <Loading /> : error ? <div className="mt-6"><ErrorNote message={error} retry={reload} /></div> : data && data.length > 0 ? (
        <div>
          {data.map((song, i) => (
            <div key={song.id} className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
              <SongCard song={song} onChanged={reload} />
            </div>
          ))}
        </div>
      ) : filtered ? (
        <div className="mt-6">
          <Empty title="No songs match. Try fewer filters.">
            <button type="button" className="btn btn-quiet" onClick={() => { setFrom(""); setGenre(""); }}>Show all songs</button>
          </Empty>
        </div>
      ) : (
        <div className="mt-6">
          <Empty title="Nothing published yet. Yours could be first.">
            <button type="button" className="btn" onClick={() => setFormOpen(true)}>Publish a song</button>
          </Empty>
        </div>
      )}
    </>
  );
}
