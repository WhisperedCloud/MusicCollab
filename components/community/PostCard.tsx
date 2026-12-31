"use client";

import { useState } from "react";
import Link from "next/link";
import { Confirm } from "@/components/community/SongCard";
import { apiJson } from "@/lib/api";
import { errorText, type CollabPost } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { timeAgo } from "@/lib/format";

// The short form a musician fills in to ask to join a song
function AskForm({ post, onSent, onCancel }: { post: CollabPost; onSent: () => void; onCancel: () => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldId = `ask-${post.id}`;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiJson(`/community/posts/${post.id}/requests`, "POST", { message });
      onSent();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="mt-4">
      <label htmlFor={fieldId} className="label">A short message to {post.author.displayName}</label>
      <textarea id={fieldId} autoFocus rows={3} maxLength={500} className="field" value={message} aria-describedby={`${fieldId}-hint`} onChange={(e) => setMessage(e.target.value)} />
      <p id={`${fieldId}-hint`} className="hint">Say what you would play. Up to 500 characters.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// What happened to my own request to join this post
function MyRequest({ status, projectId }: { status: string; projectId: string }) {
  if (status === "accepted") {
    return <p role="status" className="mt-4">You were accepted. <Link href={`/studio/${projectId}`} className="link font-medium">Open the song</Link></p>;
  }
  if (status === "declined") return <p role="status" className="mt-4 text-muted">Your request was declined.</p>;
  return <p role="status" className="mt-4">Request sent. Waiting for an answer.</p>;
}

// One collaboration post: the song's parts that are still open, and a way to ask to join.
// The person who posted it can close, reopen or delete it.
export function PostCard({ post, onChanged }: { post: CollabPost; onChanged: () => void }) {
  const { user } = useAuth();
  const mine = post.authorId === user?.id;
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const status = post.requests[0]?.status ?? (sent ? "pending" : "");

  const change = async (name: string, method: string, body?: unknown) => {
    setBusy(name);
    setError("");
    try {
      await apiJson(`/community/posts/${post.id}`, method, body);
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <article className="py-6 border-b border-rule md:grid md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] md:gap-x-16">
      <div className="min-w-0">
        <p className="mono text-muted">
          <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          {mine ? <> · Your post</> : <> · Posted by <Link href={`/community/people/${post.author.userId}`} className="text-ink hover:underline underline-offset-4">{post.author.displayName}</Link></>}
          {!post.isOpen && <> · Closed</>}
        </p>
        <h3 className="font-serif text-2xl leading-tight mt-2 break-words">{post.title}</h3>
        {post.description && <p className="mt-2 whitespace-pre-line break-words max-w-[34rem]">{post.description}</p>}
      </div>

      <div className="min-w-0 mt-4 md:mt-0">
        <p className="mono text-muted pb-2 border-b border-ink">{post.isOpen ? "Parts still open" : "Parts that were open"}</p>
        <ul>
          {post.roles.map((role) => (
            <li key={role} className="flex items-center justify-between gap-4 min-h-10 border-b border-rule">
              <span className="font-medium">{role}</span>
              {post.isOpen ? <span className="mono text-record">Open</span> : <span className="mono text-muted">Closed</span>}
            </li>
          ))}
        </ul>
        {post.genres.length > 0 && <p className="mt-2 t-small text-muted">Genre: {post.genres.join(", ")}</p>}
        {mine ? (
          <>
          <p className="hint !mt-3">{post.isOpen ? "Musicians can ask to join. Close the post when the part is filled." : "This post is closed. Nobody new can ask to join."}</p>
          <div className="mt-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
            <button type="button" className="btn btn-quiet btn-sm max-sm:min-h-11" disabled={busy === "open"} onClick={() => change("open", "PATCH", { isOpen: !post.isOpen })}>
              {busy === "open" ? "Saving…" : post.isOpen ? "Close post" : "Reopen post"}
            </button>
            <Confirm label="Delete post" question="Delete this post?" yes="Delete" busy={busy === "delete"} onConfirm={() => change("delete", "DELETE")} />
          </div>
          </>
        ) : status ? (
          <MyRequest status={status} projectId={post.projectId} />
        ) : asking ? (
          <AskForm post={post} onCancel={() => setAsking(false)} onSent={() => { setSent(true); setAsking(false); onChanged(); }} />
        ) : post.isOpen ? (
          <>
            <button type="button" className="btn mt-4 w-full" onClick={() => setAsking(true)}>Ask to join</button>
            <p className="hint">{post.author.displayName} reads your request. If they accept, the song opens in your studio.</p>
          </>
        ) : null}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </article>
  );
}
