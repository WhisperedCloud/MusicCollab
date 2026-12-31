"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { SongCard } from "@/components/community/SongCard";
import { SampleRow } from "@/components/people/SampleRow";
import { SectionHead } from "@/components/people/SectionHead";
import { Avatar, Empty, ErrorNote, Loading, Tags } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { errorText, useCommunity, type Profile, type ProfileSample, type Song } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";

// GET /community/people/:userId
interface PersonPage extends Profile {
  samples: ProfileSample[];
  songs: Song[];
  playedOn: Song[];
  _count: { followers: number; following: number };
  isBlocked: boolean;
  isFollowing: boolean;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Follow, message and block. Each change is sent to the server, then the page is loaded again.
function Actions({ person, onChanged }: { person: PersonPage; onChanged: () => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [confirmBlock, setConfirmBlock] = useState(false);
  const name = person.displayName;

  const send = async (what: "follow" | "block", method: "PUT" | "DELETE", success: string) => {
    setBusy(`${what}-${method}`);
    setError("");
    setDone("");
    try {
      await apiJson(`/community/people/${person.userId}/${what}`, method);
      setDone(success);
      setConfirmBlock(false);
      onChanged();
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mt-6">
      {confirmBlock ? (
        <div className="sheet p-4">
          <p className="font-medium">Block {name}?</p>
          <p className="text-muted mt-1 max-w-[38rem]">You will stop following each other. You will not see each other&apos;s posts, songs or messages. You can unblock later.</p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            <button type="button" className="btn btn-danger" disabled={busy !== ""} onClick={() => send("block", "PUT", `You blocked ${name}.`)}>{busy ? "Blocking…" : "Block"}</button>
            <button type="button" className="btn btn-quiet" disabled={busy !== ""} onClick={() => setConfirmBlock(false)}>Cancel</button>
          </div>
        </div>
      ) : person.isBlocked ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="text-muted flex-1">You have blocked {name}.</p>
          <button type="button" className="btn btn-quiet" disabled={busy !== ""} onClick={() => send("block", "DELETE", `You unblocked ${name}.`)}>{busy ? "Unblocking…" : "Unblock"}</button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          {person.isFollowing
            ? <button type="button" className="btn btn-quiet" disabled={busy !== ""} onClick={() => send("follow", "DELETE", `You no longer follow ${name}.`)}>{busy ? "Saving…" : "Unfollow"}</button>
            : <button type="button" className="btn" disabled={busy !== ""} onClick={() => send("follow", "PUT", `You follow ${name}.`)}>{busy ? "Saving…" : "Follow"}</button>}
          <Link href={`/community/messages/${person.userId}`} className="btn btn-quiet">Message</Link>
          <button type="button" className="btn btn-quiet sm:ml-auto" disabled={busy !== ""} onClick={() => { setDone(""); setError(""); setConfirmBlock(true); }}>Block</button>
        </div>
      )}
      <p role="status" className="hint">{done}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}

// One musician: who they are, how they sound, and what they have published
export default function PersonPageView() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data, error, loading, reload } = useCommunity<PersonPage>(`/people/${encodeURIComponent(id)}`);

  if (error) {
    return (
      <>
        <ErrorNote message={error} retry={reload} />
        <p className="mt-6"><Link href="/community/people" className="link">Back to find a musician</Link></p>
      </>
    );
  }
  if (loading || !data) return <Loading />;

  const isMe = user?.id === data.userId;
  return (
    <>
      <header className="pb-6 mb-8 border-b border-ink">
        <div className="flex items-start gap-4">
          <Avatar name={data.displayName} size="lg" />
          <div className="min-w-0">
            <h1 className="t-h2 break-words">{data.displayName}</h1>
            <p className="mono text-muted num mt-3">
              {plural(data._count.followers, "follower", "followers")} · {data._count.following} following
            </p>
          </div>
        </div>
        {isMe
          ? <p className="mt-6"><Link href="/community/profile" className="btn btn-quiet max-sm:w-full">Edit your profile</Link></p>
          : <Actions person={data} onChanged={reload} />}
      </header>

      <div className="grid12 gap-y-12">
        <div className="col-span-4 md:col-span-4 flex flex-col gap-8">
          <section aria-label="About">
            <h2 className="mono text-muted mb-2">About</h2>
            {data.bio ? <p className="whitespace-pre-line break-words">{data.bio}</p> : <p className="text-muted">Nothing written yet.</p>}
          </section>
          <section aria-label="Skills">
            <h2 className="mono text-muted mb-2">Skills</h2>
            {data.instruments.length > 0 ? <Tags items={data.instruments} /> : <p className="text-muted">None added yet.</p>}
          </section>
          <section aria-label="Genres">
            <h2 className="mono text-muted mb-2">Genres</h2>
            {data.genres.length > 0 ? <Tags items={data.genres} /> : <p className="text-muted">None added yet.</p>}
          </section>
        </div>

        <div className="col-span-4 md:col-span-8 flex flex-col gap-12">
          <section aria-label="Audio samples">
            <SectionHead title="Audio samples" />
            {data.samples.length === 0
              ? <div className="mt-5"><Empty title="No samples yet." /></div>
              : <ul>{data.samples.map((sample) => <SampleRow key={sample.id} sample={sample} owner={data} />)}</ul>}
          </section>
          <section aria-label="Published songs">
            <SectionHead title="Published songs" />
            {data.songs.length === 0
              ? <div className="mt-5"><Empty title="No published songs yet." /></div>
              : <ul>{data.songs.map((song) => <li key={song.id} className="rise"><SongCard song={song} onChanged={reload} /></li>)}</ul>}
          </section>
          {data.playedOn.length > 0 && (
            <section aria-label="Played on">
              <SectionHead title="Played on" />
              <p className="text-muted mt-2">Songs other people published, with {isMe ? "you" : data.displayName} in the credits.</p>
              <ul>{data.playedOn.map((song) => <li key={song.id} className="rise"><SongCard song={song} onChanged={reload} /></li>)}</ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
