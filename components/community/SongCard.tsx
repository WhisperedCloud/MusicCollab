"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Pause, Play, Trash2 } from "lucide-react";
import { CopyLink } from "@/components/song/SongPlayer";
import { Cover, ErrorNote, Loading, PersonLink } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { errorText, useCommunity, type Person, type Song } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { songTrack, timeAgo } from "@/lib/format";
import { usePlayer } from "@/lib/player";

interface SongComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  user: Person;
}

// A button that asks "are you sure?" in place before it does something that cannot be undone
export function Confirm({ label, question, yes, busy, onConfirm, icon }: { label: string; question: string; yes: string; busy?: boolean; onConfirm: () => void; icon?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return icon
      ? <button type="button" className="icon-btn" aria-label={label} onClick={() => setAsking(true)}><Trash2 size={16} /></button>
      : <button type="button" className="btn btn-quiet btn-sm max-sm:min-h-11" onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center gap-2">
      <span className="t-small">{question}</span>
      <button type="button" autoFocus className="btn btn-danger btn-sm max-sm:min-h-11" disabled={busy} onClick={onConfirm}>{busy ? "Working…" : yes}</button>
      <button type="button" className="btn btn-quiet btn-sm max-sm:min-h-11" disabled={busy} onClick={() => setAsking(false)}>Keep</button>
    </span>
  );
}

// One comment under a song. Its writer, or the song's owner, can delete it.
function CommentRow({ comment, canDelete, onDeleted }: { comment: SongComment; canDelete: boolean; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await apiJson(`/community/comments/${comment.id}`, "DELETE");
      onDeleted();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <li className="py-3 border-b border-rule">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <PersonLink person={comment.user} detail={timeAgo(comment.createdAt)} />
        {canDelete && <Confirm icon label={`Delete the comment by ${comment.user.displayName}`} question="Delete this comment?" yes="Delete" busy={busy} onConfirm={remove} />}
      </div>
      <p className="mt-2 whitespace-pre-line break-words max-w-[38rem]">{comment.text}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  );
}

// The comments under one song, with a form to add one. Loaded when the list is opened.
function Comments({ song, myId, onCount }: { song: Song; myId?: string; onCount: (change: number) => void }) {
  const { data, error, loading, reload } = useCommunity<SongComment[]>(`/songs/${song.id}/comments`);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const fieldId = `comment-${song.id}`;

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setNote("");
    if (!text.trim()) return setProblem("Write a comment first.");
    setBusy(true);
    setProblem("");
    try {
      await apiJson(`/community/songs/${song.id}/comments`, "POST", { text });
      setText("");
      setNote("Comment added.");
      onCount(1);
      reload();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 sm:ml-20 border-t border-rule">
      {loading && !data ? <Loading label="Loading comments…" /> : error ? <div className="py-3"><ErrorNote message={error} retry={reload} /></div> : data && data.length === 0 ? (
        <p className="py-3 text-muted">No comments yet.</p>
      ) : (
        <ul>
          {data?.map((comment) => (
            <CommentRow key={comment.id} comment={comment} canDelete={comment.userId === myId || song.author.userId === myId} onDeleted={() => { onCount(-1); setNote("Deleted."); reload(); }} />
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="pt-4">
        <label htmlFor={fieldId} className="label">Add a comment</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input id={fieldId} className="field" value={text} maxLength={500} aria-invalid={!!problem} aria-describedby={problem ? `${fieldId}-error` : undefined} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn" disabled={busy}>{busy ? "Posting…" : "Post comment"}</button>
        </div>
        {problem && <p id={`${fieldId}-error`} role="alert" className="error">{problem}</p>}
        <p role="status" className="hint">{note}</p>
      </form>
    </div>
  );
}

// One published song as a ruled row: play it, like it, read and write comments, and delete it if it is yours
export function SongCard({ song, onChanged }: { song: Song; onChanged: () => void }) {
  const { user } = useAuth();
  const isPlaying = usePlayer((s) => s.playing && s.track?.id === song.id);
  const toggle = usePlayer((s) => s.toggle);
  const [liked, setLiked] = useState(song.likes.length > 0);
  const [likes, setLikes] = useState(song._count.likes);
  const [comments, setComments] = useState(song._count.comments);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const mine = song.author.userId === user?.id;
  const credited = !mine && song.credits.some((credit) => credit.user.userId === user?.id);

  const like = async () => {
    const next = !liked;
    setBusy("like");
    setError("");
    try {
      await apiJson(`/community/songs/${song.id}/like`, next ? "PUT" : "DELETE");
      setLiked(next);
      setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    setBusy("delete");
    setError("");
    try {
      await apiJson(`/community/songs/${song.id}`, "DELETE");
      onChanged();
    } catch (e) {
      setError(errorText(e));
      setBusy("");
    }
  };

  const uncredit = async () => {
    setBusy("credit");
    setError("");
    try {
      await apiJson(`/community/songs/${song.id}/credits/me`, "DELETE");
      onChanged();
    } catch (e) {
      setError(errorText(e));
      setBusy("");
    }
  };

  return (
    <article className="py-5 border-b border-rule">
      <div className="flex items-start gap-4">
        <Cover id={song.id} className="w-16 h-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-xl leading-tight break-words"><Link href={`/songs/${song.id}`} className="hover:underline underline-offset-4">{song.title}</Link></h2>
          <p className="t-small text-muted mt-1.5">
            Published by <Link href={`/community/people/${song.author.userId}`} className="text-ink font-medium hover:underline underline-offset-4">{song.author.displayName}</Link>
            {" · "}<time dateTime={song.createdAt}>{timeAgo(song.createdAt)}</time>
            {song.genre && <> · {song.genre}</>}
          </p>
        </div>
        <button type="button" className="btn btn-quiet shrink-0" aria-label={isPlaying ? `Pause ${song.title}` : `Play ${song.title}`} onClick={() => toggle(songTrack(song))}>
          {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          <span className="max-sm:hidden">{isPlaying ? "Pause" : "Play"}</span>
        </button>
      </div>

      <div className="mt-3 sm:-mt-1 sm:ml-20">
        {song.description && <p className="whitespace-pre-line break-words max-w-[38rem]">{song.description}</p>}
        {song.credits.length > 0 && (
          <p className="t-small text-muted mt-2 max-w-[38rem] break-words">
            <span className="sr-only">Credits: </span>Played by{" "}
            {song.credits.map((credit, i) => (
              <span key={credit.user.userId}>
                {i > 0 && ", "}
                <Link href={`/community/people/${credit.user.userId}`} className="text-ink hover:underline underline-offset-4">{credit.user.displayName}</Link>
                {credit.role && <> ({credit.role.toLowerCase()})</>}
              </span>
            ))}
          </p>
        )}

        <div className="mt-1 -ml-2 flex flex-wrap items-center gap-x-3">
          <button type="button" className="inline-flex items-center gap-2 min-h-11 px-2 rounded-[3px] hover:bg-ink/5 disabled:opacity-40" aria-pressed={liked} aria-label={`${liked ? "Unlike" : "Like"} ${song.title}. Likes: ${likes}`} disabled={busy === "like"} onClick={like}>
            <Heart size={18} fill={liked ? "currentColor" : "none"} />
            <span>{liked ? "Liked" : "Like"}</span>
            <span className="num text-muted">{likes}</span>
          </button>
          <button type="button" className="inline-flex items-center gap-2 min-h-11 px-2 rounded-[3px] hover:bg-ink/5" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="link">{open ? "Hide comments" : "Comments"}</span>
            <span className="num text-muted">{comments}</span>
          </button>
          <CopyLink path={`/songs/${song.id}`} className="link inline-flex items-center min-h-11 px-2" />
          {credited && <span className="ml-auto pl-2"><Confirm label="Remove my credit" question="Take your name off this song?" yes="Remove" busy={busy === "credit"} onConfirm={uncredit} /></span>}
          {mine && <span className="ml-auto pl-2"><Confirm label="Delete song" question="Delete this song for everyone?" yes="Delete" busy={busy === "delete"} onConfirm={remove} /></span>}
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </div>

      {open && <Comments song={song} myId={user?.id} onCount={(change) => setComments((n) => Math.max(0, n + change))} />}
    </article>
  );
}
