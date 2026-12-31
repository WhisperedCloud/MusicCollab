"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Dropdown } from "@/components/Dropdown";
import { SectionHead } from "@/components/people/SectionHead";
import { ChipSelect, Empty, ErrorNote, Loading, PageHead, PersonLink } from "@/components/ui";
import { PostCard } from "@/components/community/PostCard";
import { Confirm } from "@/components/community/SongCard";
import { apiJson } from "@/lib/api";
import { GENRES, INSTRUMENTS, errorText, refreshCounts, useCommunity, type CollabPost, type Person } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { timeAgo } from "@/lib/format";

const MAX_TAGS = 10;
const STEPS = [
  ["Post what your song needs", "Pick one of your songs and say which part is missing."],
  ["Musicians ask to join", "Each request comes with a short message. Listen to their songs first."],
  ["Accept one", "They join the song and can record their part in the studio."],
];

interface Project {
  id: string;
  title: string;
  ownerId: string;
}

// One item of GET /community/requests
interface JoinRequest {
  id: string;
  message: string;
  createdAt: string;
  user: Person;
  post: { title: string; project: { title: string } };
}

type Errors = Partial<Record<"project" | "title" | "roles" | "genres" | "form", string>>;

// The form to post what one of my songs needs
function PostForm({ preselect, onPosted, onCancel }: { preselect: string; onPosted: () => void; onCancel: () => void }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState<{ list?: Project[]; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState(preselect);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    apiJson<Project[]>("/projects").then(
      (list) => current && setProjects({ list }),
      (error) => current && setProjects({ error: errorText(error) })
    );
    return () => { current = false; };
  }, [attempt]);

  // Only my own songs can be posted
  const mine = projects.list?.filter((p) => p.ownerId === user?.id) ?? [];
  const projectId = mine.some((p) => p.id === chosen) ? chosen : "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (!projectId) found.project = "Choose one of your songs.";
    if (!title.trim()) found.title = "Enter a title.";
    if (roles.length === 0) found.roles = "Choose at least one part.";
    if (roles.length > MAX_TAGS) found.roles = `Choose up to ${MAX_TAGS} parts.`;
    if (genres.length > MAX_TAGS) found.genres = `Choose up to ${MAX_TAGS} genres.`;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await apiJson("/community/posts", "POST", { projectId, title, description, roles, genres });
      onPosted();
    } catch (e) {
      setErrors({ form: errorText(e) });
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="post-form-title" className="sheet p-5 md:p-8 mb-10">
      <h2 id="post-form-title" className="t-h3">Post what your song needs</h2>
      {!projects.list && !projects.error ? <Loading label="Loading your songs…" /> : projects.error ? (
        <div className="mt-4"><ErrorNote message={projects.error} retry={() => { setProjects({}); setAttempt((n) => n + 1); }} /></div>
      ) : mine.length === 0 ? (
        <div className="mt-4">
          <p>You have no songs yet. Start one, then post what it needs.</p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            <Link href="/dashboard?new=1" className="btn">Start a song</Link>
            <button type="button" className="btn btn-quiet" onClick={onCancel}>Cancel</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-6 grid gap-5 max-w-[38rem]">
          <div>
            <label htmlFor="post-project" className="label">Song</label>
            <select id="post-project" autoFocus className="field" value={projectId} aria-invalid={!!errors.project} aria-describedby={errors.project ? "post-project-error" : undefined} onChange={(e) => setChosen(e.target.value)}>
              <option value="">Choose a song</option>
              {mine.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
            {errors.project && <p id="post-project-error" role="alert" className="error">{errors.project}</p>}
          </div>
          <div>
            <label htmlFor="post-title" className="label">Title</label>
            <input id="post-title" className="field" value={title} maxLength={100} aria-invalid={!!errors.title} aria-describedby={errors.title ? "post-title-error" : "post-title-hint"} onChange={(e) => setTitle(e.target.value)} />
            {errors.title ? <p id="post-title-error" role="alert" className="error">{errors.title}</p> : <p id="post-title-hint" className="hint">Say what is missing, in a few words.</p>}
          </div>
          <div>
            <label htmlFor="post-description" className="label">Description</label>
            <textarea id="post-description" rows={4} className="field" value={description} maxLength={1000} aria-describedby="post-description-hint" onChange={(e) => setDescription(e.target.value)} />
            <p id="post-description-hint" className="hint">You can leave this empty. Up to 1000 characters.</p>
          </div>
          <div>
            <p className="label">Parts you need</p>
            <ChipSelect label="Parts you need" options={INSTRUMENTS} value={roles} onChange={setRoles} />
            {errors.roles && <p role="alert" className="error">{errors.roles}</p>}
          </div>
          <div>
            <p className="label">Genres</p>
            <ChipSelect label="Genres" options={GENRES} value={genres} onChange={setGenres} />
            {errors.genres ? <p role="alert" className="error">{errors.genres}</p> : <p className="hint">You can leave this empty.</p>}
          </div>
          {errors.form && <ErrorNote message={errors.form} />}
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="submit" className="btn" disabled={busy}>{busy ? "Posting…" : "Post"}</button>
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={onCancel}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}

// One person asking to join one of my songs, with Accept and Decline
function RequestRow({ request, index, onAnswered }: { request: JoinRequest; index: number; onAnswered: (note: string) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const name = request.user.displayName;

  const answer = async (status: "accepted" | "declined") => {
    setBusy(status);
    setError("");
    try {
      await apiJson(`/community/requests/${request.id}`, "PATCH", { status });
      onAnswered(status === "accepted" ? `Accepted. ${name} is now in ${request.post.project.title}.` : `Declined the request from ${name}.`);
    } catch (e) {
      setError(errorText(e));
      setBusy("");
    }
  };

  return (
    <li className="rise py-5 border-b border-rule md:grid md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-8 md:items-start" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <div className="min-w-0">
        <PersonLink person={request.user} detail={request.user.instruments.join(", ") || undefined} />
        <p className="mt-3">Wants to join <span className="font-medium">{request.post.project.title}</span>, from your post “{request.post.title}”.</p>
        {request.message && <p className="mt-2 pl-3 border-l border-rule-strong whitespace-pre-line break-words max-w-[38rem]">{request.message}</p>}
        <p className="mono text-muted mt-3">
          <time dateTime={request.createdAt}>{timeAgo(request.createdAt)}</time> · <Link href={`/community/people/${request.user.userId}`} className="link">Hear {name}</Link>
        </p>
      </div>
      <div className="mt-4 md:mt-0 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
        <button type="button" className="btn btn-sm max-sm:min-h-11" disabled={!!busy} onClick={() => answer("accepted")}>{busy === "accepted" ? "Accepting…" : "Accept"}</button>
        <Confirm label="Decline" question={`Decline ${name}?`} yes="Decline" busy={busy === "declined"} onConfirm={() => answer("declined")} />
      </div>
      {error && <p role="alert" className="error md:col-span-2">{error}</p>}
    </li>
  );
}

// The requests waiting for my answer
function Requests() {
  const { data, error, loading, reload } = useCommunity<JoinRequest[]>("/requests");
  const [note, setNote] = useState("");

  return (
    <section aria-label="Requests to join your songs">
      <SectionHead title="Requests to join your songs" note={data && data.length > 0 ? `${data.length} waiting` : undefined} lead="When a musician asks to join one of your posts, it shows here. Accept, and they can open the song in the studio." />
      <p role="status" className={note ? "py-3 border-b border-rule font-medium" : "sr-only"}>{note}</p>
      {loading && !data ? <Loading /> : error ? <div className="mt-4"><ErrorNote message={error} retry={reload} /></div> : data && data.length > 0 ? (
        <ul>
          {data.map((request, i) => (
            <RequestRow key={request.id} index={i} request={request} onAnswered={(text) => { setNote(text); reload(); refreshCounts(); }} />
          ))}
        </ul>
      ) : (
        <p className="py-5 text-muted border-b border-rule">Nobody is waiting for an answer.</p>
      )}
    </section>
  );
}

// The collaborations page: requests to join my songs, then every open post, with filters
function Collabs() {
  const router = useRouter();
  const fromProject = useSearchParams().get("project") ?? "";
  const [formOpen, setFormOpen] = useState(!!fromProject);
  const [role, setRole] = useState("");
  const [genre, setGenre] = useState("");
  const [note, setNote] = useState("");
  const query = new URLSearchParams({ ...(role && { role }), ...(genre && { genre }) }).toString();
  const { data, error, loading, reload } = useCommunity<CollabPost[]>(`/posts${query ? `?${query}` : ""}`);
  const { user } = useAuth();
  const filtered = !!(role || genre);
  const yours = data?.filter((post) => post.authorId === user?.id) ?? [];
  const others = data?.filter((post) => post.authorId !== user?.id) ?? [];
  const list = (posts: CollabPost[]) => posts.map((post, i) => (
    <div key={post.id} className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
      <PostCard post={post} onChanged={reload} />
    </div>
  ));

  const closeForm = () => {
    setFormOpen(false);
    if (fromProject) router.replace("/community/collabs");
  };

  return (
    <>
      <PageHead title="Songs that need a part" lead="A post says which part a song is missing. Musicians ask to join, and the owner picks one.">
        {!formOpen && <button type="button" className="btn max-sm:w-full" onClick={() => { setNote(""); setFormOpen(true); }}>Post what your song needs</button>}
      </PageHead>

      {formOpen && <PostForm preselect={fromProject} onCancel={closeForm} onPosted={() => { closeForm(); setNote("Posted. Your post is in the list."); reload(); }} />}
      <p role="status" className={note ? "mb-8 px-4 py-3 border border-ink bg-sheet font-medium" : "sr-only"}>{note}</p>

      <ol aria-label="How it works" className="grid sm:grid-cols-3 gap-x-10 gap-y-4 mb-10">
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <p className="mono num text-muted">{String(i + 1).padStart(2, "0")}</p>
            <p className="font-medium mt-1">{title}</p>
            <p className="t-small text-muted mt-0.5">{text}</p>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-12">
        <Requests />

        {yours.length > 0 && (
          <section aria-label="Your posts">
            <SectionHead title="Your posts" lead="Posts you made for your own songs. Close one when its part is filled." />
            <div>{list(yours)}</div>
          </section>
        )}

        <section aria-label="Posts from other musicians">
          <SectionHead title="Posts from other musicians" lead="Songs with a part still open. Choose the part you play, then ask to join.">
            <div className="grid grid-cols-2 gap-3 md:w-[26rem]">
              <Dropdown label="Part" any="Any part" options={INSTRUMENTS} value={role} onChange={setRole} />
              <Dropdown label="Genre" any="Any genre" options={GENRES} value={genre} onChange={setGenre} />
            </div>
          </SectionHead>

          {loading ? <Loading /> : error ? <div className="mt-6"><ErrorNote message={error} retry={reload} /></div> : others.length > 0 ? (
            <div>{list(others)}</div>
          ) : filtered ? (
            <div className="mt-6">
              <Empty title="No posts match. Try fewer filters.">
                <button type="button" className="btn btn-quiet" onClick={() => { setRole(""); setGenre(""); }}>Clear filters</button>
              </Empty>
            </div>
          ) : (
            <div className="mt-6">
              <Empty title="No open posts from other musicians yet.">
                <button type="button" className="btn" onClick={() => setFormOpen(true)}>Post what your song needs</button>
              </Empty>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export default function CollabsPage() {
  return <Suspense fallback={<Loading />}><Collabs /></Suspense>;
}
