import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { CopyLink, SongPlayer } from "@/components/song/SongPlayer";
import { API_URL, SERVER_URL } from "@/lib/api";

// GET /public/songs/:id
interface PublicSong {
  id: string;
  title: string;
  description: string;
  genre: string | null;
  url: string;
  createdAt: string;
  author: { displayName: string; instruments: string[] };
  credits: { name: string; role: string }[];
  _count: { likes: number; comments: number };
}

// A published song is always read fresh: it can be deleted, and its credits can change
async function load(id: string): Promise<PublicSong | null> {
  const response = await fetch(`${API_URL}/public/songs/${encodeURIComponent(id)}`, { cache: "no-store" }).catch(() => null);
  return response?.ok ? response.json() : null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const song = await load((await params).id);
  if (!song) return { title: "Song not found · CollabMusic" };
  const names = song.credits.length ? song.credits.map((credit) => credit.name).join(", ") : song.author.displayName;
  const description = song.description || `A song by ${names}, made on CollabMusic.`;
  return { title: `${song.title} · ${names} · CollabMusic`, description, openGraph: { title: `${song.title} · ${names}`, description, type: "music.song" } };
}

// One published song, open to anyone with the link: listen, and see who made it
export default async function SongPage({ params }: { params: Promise<{ id: string }> }) {
  const song = await load((await params).id);
  if (!song) notFound();
  const credits = song.credits.length ? song.credits : [{ name: song.author.displayName, role: song.author.instruments.join(", ") }];
  const published = new Date(song.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <>
      <PublicNav />
      <main id="content" className="flex-1">
        <article className="page pt-14 md:pt-24 pb-20 md:pb-28">
          <p className="mono text-muted rise">Published song{song.genre && <> · {song.genre}</>}</p>
          <h1 className="t-display mt-6 max-w-[52rem] break-words rise" style={{ "--i": 1 } as React.CSSProperties}>{song.title}</h1>
          <p className="t-lead text-muted mt-5 rise" style={{ "--i": 2 } as React.CSSProperties}>Published by {song.author.displayName} on <time dateTime={song.createdAt}>{published}</time></p>

          <div className="sheet mt-10 md:mt-14 rise" style={{ "--i": 3 } as React.CSSProperties}>
            <div className="px-5 md:px-8 py-7 md:py-9">
              <SongPlayer id={song.id} src={`${SERVER_URL}${song.url}`} title={song.title} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 md:px-8 py-4 border-t border-ink">
              <p className="mono num text-muted">{plural(song._count.likes, "like", "likes")} · {plural(song._count.comments, "comment", "comments")}</p>
              <CopyLink className="btn btn-quiet btn-sm max-sm:min-h-11" />
            </div>
          </div>

          <div className="grid12 gap-y-12 mt-14 md:mt-20">
            <section aria-labelledby="credits" className="col-span-4 md:col-span-7">
              <h2 id="credits" className="mono text-muted pb-3 border-b border-ink font-sans">Credits</h2>
              <ol>
                {credits.map((credit, i) => (
                  <li key={`${credit.name}${i}`} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-5 border-b border-rule">
                    <span aria-hidden className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <span className="t-h3 break-words">{credit.name}</span>
                    <span className="mono text-muted text-right max-w-[11rem] break-words">{credit.role || "Musician"}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="about" className="col-span-4 md:col-span-4 md:col-start-9">
              <h2 id="about" className="mono text-muted pb-3 border-b border-ink font-sans">About this song</h2>
              <p className="mt-5 whitespace-pre-line break-words">{song.description || "No description was written for this song."}</p>
              <p className="t-small text-muted mt-5">Made on CollabMusic, where musicians find the person a song is missing and finish it together online.</p>
            </section>
          </div>
        </article>

        <section className="rule-top">
          <div className="page section grid12">
            <div className="sheet col-span-4 md:col-span-10 md:col-start-2">
              <p className="flex items-baseline justify-between gap-4 px-5 md:px-8 py-4 border-b border-ink"><span className="font-serif text-[1.3125rem]">Your song</span><span className="mono text-muted">Free plan</span></p>
              <div className="bg-record-soft px-5 md:px-8 py-12 md:py-16 grid12 items-center gap-y-8">
                <div className="col-span-4 md:col-span-8">
                  <p className="mono open">01 · Open</p>
                  <h2 className="t-h2 mt-4">Have a song that is missing someone?</h2>
                  <p className="t-lead text-muted mt-3">Post it, choose who plays the missing part, and finish it together.</p>
                </div>
                <p className="col-span-4 md:col-span-4 md:justify-self-end"><Link href="/join" className="btn btn-lg max-md:w-full">Start a song, free</Link></p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
