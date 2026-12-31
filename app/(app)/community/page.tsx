"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dropdown } from "@/components/Dropdown";
import { PostCard } from "@/components/community/PostCard";
import { SongCard } from "@/components/community/SongCard";
import { SectionHead } from "@/components/people/SectionHead";
import { Cover, Empty, ErrorNote, Loading, PageHead, PersonLink } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { GENRES, INSTRUMENTS, errorText, useCommunity, type Feed, type Profile } from "@/lib/community";
import { timeAgo } from "@/lib/format";

// One item of GET /projects: a song the member owns or has joined
interface Project {
  id: string;
  title: string;
  bpm: number;
  updatedAt: string;
}

const RECENT = 4;

// Loads the member's songs, newest change first
function useProjects() {
  const [state, setState] = useState<{ version?: number; data?: Project[]; error?: string }>({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    apiJson<Project[]>("/projects").then(
      (data) => current && setState({ version, data: [...data].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }),
      (error) => current && setState({ version, error: errorText(error) })
    );
    return () => { current = false; };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, loading: state.version !== version, reload };
}

// The member's most recent song, drawn as a sheet, with their other recent songs ruled under it
function YourSong() {
  const { data, error, loading, reload } = useProjects();

  if (loading) return <Loading />;
  if (error || !data) return <ErrorNote message={error ?? "Something went wrong."} retry={reload} />;
  if (data.length === 0) {
    return (
      <Empty title="You have no songs yet. Start your first one.">
        <Link href="/dashboard?new=1" className="btn">Start a song</Link>
      </Empty>
    );
  }

  const [latest, ...others] = data.slice(0, RECENT);
  return (
    <>
      <div className="sheet rise p-5 md:p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <Cover id={latest.id} className="w-20 h-20 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="mono text-muted">Your most recent song</p>
          <p className="t-h3 mt-2 break-words">{latest.title}</p>
          <p className="mono text-muted num mt-2">{latest.bpm} BPM · Changed {timeAgo(latest.updatedAt)}</p>
        </div>
        <Link href={`/studio/${latest.id}`} className="btn max-sm:w-full">Open the studio</Link>
      </div>
      {others.length > 0 && (
        <ul aria-label="Your other recent songs">
          {others.map((project, i) => (
            <li key={project.id} className="rise border-b border-rule" style={{ "--i": i + 1 } as React.CSSProperties}>
              <Link href={`/studio/${project.id}`} className="group flex items-center justify-between gap-4 min-h-12 py-2">
                <span className="min-w-0 truncate font-medium group-hover:underline underline-offset-4">{project.title}</span>
                <span className="mono text-muted num shrink-0">Changed {timeAgo(project.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// What is new in the community: posts that need a part, published songs and musicians
function FeedSections() {
  const { data, error, loading, reload } = useCommunity<Feed>("/feed");
  const [role, setRole] = useState("");
  const [genre, setGenre] = useState("");

  if (error) return <ErrorNote message={error} retry={reload} />;
  if (loading || !data) return <Loading />;

  const posts = data.posts.filter((post) => (!role || post.roles.includes(role)) && (!genre || post.genres.includes(genre)));

  return (
    <div className="flex flex-col gap-12">
      <section aria-label="Songs that need a part">
        <SectionHead title="Songs that need a part" lead="Songs from other musicians with a part still open. Ask to join one you could play." href="/community/collabs" linkLabel="All posts">
          <div className="grid grid-cols-2 gap-3 md:w-[22rem]">
            <Dropdown label="Part" any="Any part" options={INSTRUMENTS} value={role} onChange={setRole} />
            <Dropdown label="Genre" any="Any genre" options={GENRES} value={genre} onChange={setGenre} />
          </div>
        </SectionHead>
        {data.posts.length === 0 ? (
          <div className="mt-5">
            <Empty title="No open posts yet. Post what your song needs.">
              <Link href="/community/collabs" className="btn btn-quiet">Go to collaborations</Link>
            </Empty>
          </div>
        ) : posts.length === 0 ? (
          <div className="mt-5">
            <Empty title="No posts match here. See all posts, or try fewer filters.">
              <button type="button" className="btn btn-quiet" onClick={() => { setRole(""); setGenre(""); }}>Clear filters</button>
            </Empty>
          </div>
        ) : (
          <ul>{posts.map((post) => <li key={post.id} className="rise"><PostCard post={post} onChanged={reload} /></li>)}</ul>
        )}
      </section>

      <section aria-label="New published songs">
        <SectionHead title="New published songs" lead="Finished songs the community has published. Press play to listen." href="/community/songs" linkLabel="All songs" />
        {data.songs.length === 0 ? (
          <div className="mt-5"><Empty title="Nothing published yet. Yours could be first." /></div>
        ) : (
          <ul>{data.songs.map((song) => <li key={song.id} className="rise"><SongCard song={song} onChanged={reload} /></li>)}</ul>
        )}
      </section>

      <section aria-label="New people">
        <SectionHead title="New people" lead="Musicians who joined recently. Open a name to hear what they play." href="/community/people" linkLabel="Find a musician" />
        {data.people.length === 0 ? (
          <p className="text-muted py-5">No new musicians yet.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10">
            {data.people.map((person) => (
              <li key={person.userId} className="rise border-b border-rule py-3 min-w-0">
                <PersonLink person={person} detail={person.instruments.slice(0, 2).join(", ") || undefined} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// The home feed. A member without a profile yet is sent to set one up first.
export default function HomePage() {
  const router = useRouter();
  const { data, error, loading, reload } = useCommunity<Profile | null>("/profile");
  const name = data?.displayName;
  const needsSetup = !loading && !error && !name;

  useEffect(() => {
    if (needsSetup) router.replace("/community/profile");
  }, [needsSetup, router]);

  if (error) return <ErrorNote message={error} retry={reload} />;
  if (!name) return <Loading />;

  return (
    <>
      <PageHead title={`Welcome, ${name}`} lead="Your song, and what is new.">
        <Link href="/dashboard" className="btn btn-quiet">All your songs</Link>
      </PageHead>
      <section aria-label="Your songs" className="mb-12"><YourSong /></section>
      <FeedSections />
    </>
  );
}
