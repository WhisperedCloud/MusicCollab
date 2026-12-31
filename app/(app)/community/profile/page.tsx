"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { SampleRow } from "@/components/people/SampleRow";
import { SectionHead } from "@/components/people/SectionHead";
import { ChipSelect, Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { GENRES, INSTRUMENTS, errorText, useCommunity, type PlanInfo, type Profile, type ProfileSample } from "@/lib/community";
import { PLANS } from "@/lib/plans";
import { usePlayer } from "@/lib/player";

// These limits are the server's own (server/routes/community.ts)
const MAX_SAMPLES = 3;
const MAX_NAME = 50;
const MAX_ABOUT = 500;
const MAX_CHOICES = 10;
const MAX_TITLE = 80;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const AUDIO_TYPES = [".wav", ".mp3", ".m4a", ".aac", ".ogg", ".flac", ".webm"];

// Name, about, skills and genres. Saving for the first time creates the profile.
function ProfileForm({ profile, firstTime, onSaved }: { profile: Profile | null; firstTime: boolean; onSaved: () => void }) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [instruments, setInstruments] = useState(profile?.instruments ?? []);
  const [genres, setGenres] = useState(profile?.genres ?? []);
  const [problems, setProblems] = useState<{ name?: string; skills?: string; genres?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const found = {
      name: displayName.trim() ? undefined : "Enter your name.",
      skills: instruments.length > MAX_CHOICES ? `Choose up to ${MAX_CHOICES} skills.` : undefined,
      genres: genres.length > MAX_CHOICES ? `Choose up to ${MAX_CHOICES} genres.` : undefined,
    };
    setProblems(found);
    if (found.name) nameInput.current?.focus();
    if (found.name || found.skills || found.genres) return;

    setBusy(true);
    try {
      await apiJson("/community/profile", "PUT", { displayName: displayName.trim(), bio: bio.trim(), instruments, genres });
      setSaved(true);
      onSaved();
    } catch (problem) {
      setProblems({ form: errorText(problem) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-7">
      <div>
        <label htmlFor="profile-name" className="label">Name</label>
        <input ref={nameInput} id="profile-name" className="field" value={displayName} maxLength={MAX_NAME} autoComplete="name" aria-invalid={!!problems.name} aria-describedby={problems.name ? "profile-name-error" : "profile-name-hint"} onChange={(event) => setDisplayName(event.target.value)} />
        {problems.name
          ? <p id="profile-name-error" role="alert" className="error">{problems.name}</p>
          : <p id="profile-name-hint" className="hint">The name other musicians see.</p>}
      </div>

      <div>
        <label htmlFor="profile-about" className="label">About</label>
        <textarea id="profile-about" className="field" rows={5} value={bio} maxLength={MAX_ABOUT} aria-describedby="profile-about-hint" onChange={(event) => setBio(event.target.value)} />
        <p id="profile-about-hint" className="hint num">What you play, and what you want to work on. {bio.length} of {MAX_ABOUT} characters.</p>
      </div>

      <div>
        <p className="label">Skills</p>
        <ChipSelect label="Skills" options={INSTRUMENTS} value={instruments} onChange={setInstruments} />
        {problems.skills ? <p role="alert" className="error">{problems.skills}</p> : <p className="hint">Posts that need these skills are shown to you first.</p>}
      </div>

      <div>
        <p className="label">Genres</p>
        <ChipSelect label="Genres" options={GENRES} value={genres} onChange={setGenres} />
        {problems.genres && <p role="alert" className="error">{problems.genres}</p>}
      </div>

      {problems.form && <ErrorNote message={problems.form} />}
      <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Saving…" : firstTime ? "Save and continue" : "Save"}</button>
        <p role="status" className="text-muted">{saved && !busy ? "Saved." : ""}</p>
      </div>
      {firstTime && <p className="hint">You can add audio samples after you save.</p>}
    </form>
  );
}

// The delete control at the end of a sample's row. It asks once before deleting.
function DeleteSample({ sample, onDeleted }: { sample: ProfileSample; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await apiJson(`/community/samples/${sample.id}`, "DELETE");
      if (usePlayer.getState().track?.id === sample.id) usePlayer.getState().close();
      onDeleted();
    } catch (problem) {
      setError(errorText(problem));
      setBusy(false);
    }
  };

  if (!asking) {
    return <button type="button" className="icon-btn" aria-label={`Delete ${sample.title}`} onClick={() => setAsking(true)}><Trash2 size={18} /></button>;
  }
  return (
    <div className="basis-full sm:basis-auto flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-danger max-sm:flex-1" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Delete"}</button>
      <button type="button" className="btn btn-quiet max-sm:flex-1" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
      {error && <p role="alert" className="error basis-full !mt-0">{error}</p>}
    </div>
  );
}

// The form that adds one audio sample: a title and a file
function AddSample({ onAdded }: { onAdded: () => void }) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [problems, setProblems] = useState<{ title?: string; file?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const extension = file ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
    const found = {
      title: title.trim() ? undefined : "Enter a title.",
      file: !file ? "Choose an audio file."
        : !AUDIO_TYPES.includes(extension) ? "Choose a WAV, MP3, M4A, AAC, OGG, FLAC or WEBM file."
        : file.size > MAX_FILE_BYTES ? "Audio files can be up to 100 MB."
        : undefined,
    };
    setProblems(found);
    if (!file || found.title || found.file) return;

    const body = new FormData();
    body.append("title", title.trim());
    body.append("file", file);
    setBusy(true);
    try {
      await apiJson("/community/samples", "POST", body);
      setTitle("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      onAdded();
    } catch (problem) {
      setProblems({ form: errorText(problem) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={add} className="sheet p-5 mt-6 flex flex-col gap-5">
      <h3>Add a sample</h3>
      <div>
        <label htmlFor="sample-title" className="label">Title</label>
        <input id="sample-title" className="field" value={title} maxLength={MAX_TITLE} aria-invalid={!!problems.title} aria-describedby={problems.title ? "sample-title-error" : undefined} onChange={(event) => setTitle(event.target.value)} />
        {problems.title && <p id="sample-title-error" role="alert" className="error">{problems.title}</p>}
      </div>
      <div>
        <label htmlFor="sample-file" className="label">Audio file</label>
        <input ref={fileInput} id="sample-file" type="file" accept={AUDIO_TYPES.join(",")} className="field file:mr-3 file:border-0 file:bg-transparent file:font-medium file:underline file:underline-offset-4 file:cursor-pointer" aria-invalid={!!problems.file} aria-describedby={problems.file ? "sample-file-error" : "sample-file-hint"} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        {problems.file
          ? <p id="sample-file-error" role="alert" className="error">{problems.file}</p>
          : <p id="sample-file-hint" className="hint">WAV, MP3, M4A, AAC, OGG, FLAC or WEBM. Up to 100 MB.</p>}
      </div>
      {problems.form && <ErrorNote message={problems.form} />}
      <button type="submit" className="btn sm:self-start" disabled={busy}>{busy ? "Uploading…" : "Add sample"}</button>
    </form>
  );
}

// The member's audio samples: list, play, delete, and add up to three
function Samples({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const [done, setDone] = useState("");
  const samples = profile.samples ?? [];
  const changed = (message: string) => {
    setDone(message);
    onChanged();
  };

  return (
    <section aria-label="Audio samples">
      <SectionHead title="Audio samples" note={`${samples.length} of ${MAX_SAMPLES}`} />
      <p className="hint mb-2">You can have up to {MAX_SAMPLES} samples.</p>
      {samples.length === 0 ? (
        <div className="mt-4"><Empty title="Add a sample so people can hear you." /></div>
      ) : (
        <ul>
          {samples.map((sample) => (
            <SampleRow key={sample.id} sample={sample} owner={profile}>
              <DeleteSample sample={sample} onDeleted={() => changed("Deleted.")} />
            </SampleRow>
          ))}
        </ul>
      )}
      <p role="status" className="hint">{done}</p>
      {samples.length < MAX_SAMPLES
        ? <AddSample onAdded={() => changed("Sample added.")} />
        : <p className="text-muted mt-4">You have {MAX_SAMPLES} samples, the most allowed. Delete one to add another.</p>}
    </section>
  );
}

// The member's plan and what they have used so far
function PlanNote({ plan }: { plan: ReturnType<typeof useCommunity<PlanInfo>> }) {
  const { data, error, loading, reload } = plan;
  if (error) return <ErrorNote message={error} retry={reload} />;
  if (loading || !data) return <Loading />;

  const name = PLANS.find((item) => item.id === data.plan)?.name ?? data.plan;
  const usage = [
    ["Songs started", String(data.usage.projects)],
    ["Songs published", String(data.usage.songs)],
    ["Audio samples", `${data.usage.samples} of ${MAX_SAMPLES}`],
  ];
  return (
    <aside aria-label="Your plan" className="sheet p-5">
      <p className="mono text-muted">Your plan</p>
      <p className="t-h3 mt-2">{name}</p>
      <dl className="mt-4 border-t border-rule">
        {usage.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 border-b border-rule">
            <dt className="text-muted">{label}</dt>
            <dd className="mono num">{value}</dd>
          </div>
        ))}
      </dl>
      <Link href="/plans" className="link inline-flex items-center min-h-11 mt-2">See plans</Link>
    </aside>
  );
}

// Your profile. The first visit, before a profile exists, is the set-up step that leads to the home feed.
export default function ProfilePage() {
  const router = useRouter();
  const { data, error, loading, reload } = useCommunity<Profile | null>("/profile");
  const plan = useCommunity<PlanInfo>("/plan");

  if (error) return <ErrorNote message={error} retry={reload} />;
  if (loading || data === undefined) return <Loading />;

  const firstTime = !data?.displayName;
  const samplesChanged = () => {
    reload();
    plan.reload();
  };

  return (
    <>
      <PageHead title={firstTime ? "Set up your profile" : "Your profile"} lead={firstTime ? "Say who you are and what you play. Then you can find people and be found." : "What other musicians see when they find you."}>
        {data && !firstTime && <Link href={`/community/people/${data.userId}`} className="btn btn-quiet">See your page</Link>}
      </PageHead>

      <div className="grid12 gap-y-12">
        <div className="col-span-4 md:col-span-8 flex flex-col gap-14">
          <ProfileForm profile={data} firstTime={firstTime} onSaved={firstTime ? () => router.push("/community") : reload} />
          {data && !firstTime && <Samples profile={data} onChanged={samplesChanged} />}
        </div>
        <div className="col-span-4 md:col-span-4">
          <PlanNote plan={plan} />
        </div>
      </div>
    </>
  );
}
