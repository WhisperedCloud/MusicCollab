"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { errorText } from "@/lib/community";
import type { Engine } from "@/components/studio/engine";
import { TimeCode } from "@/components/studio/Transport";
import { timecode, type ChatMessage, type StudioComment } from "@/components/studio/types";

export type PanelTab = "mix" | "comments" | "chat";

const hourMinute = (date: string) => {
  const time = new Date(date);
  return Number.isNaN(time.getTime()) ? "" : time.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
};

// Comments, each tied to a moment in the song. Clicking one moves the playhead there.
function Comments({ engine, comments, nameOf, onAdd }: { engine: Engine; comments: StudioComment[]; nameOf: (userId: string) => string; onAdd: (text: string, at: number) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await onAdd(text.trim(), Math.round(engine.getTime() * 10) / 10);
      setText("");
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {comments.length ? (
          <ol>
            {comments.map((comment, i) => (
              <li key={comment.id} className="border-b border-rule">
                <button type="button" className="w-full text-left px-5 py-3 hover:bg-sheet transition-colors" aria-label={`Go to ${timecode(comment.timestamp)}. ${nameOf(comment.userId)}: ${comment.text}`} onClick={() => engine.seek(comment.timestamp)}>
                  <span className="flex items-baseline gap-2 mono text-muted">
                    <span className="num text-ink">{String(i + 1).padStart(2, "0")}</span>
                    <span className="num">{timecode(comment.timestamp)}</span>
                    <span className="truncate normal-case tracking-normal font-sans">{nameOf(comment.userId)}</span>
                  </span>
                  <span className="block mt-1 break-words">{comment.text}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-5 py-6 text-muted">No comments yet. Move the playhead to a moment in the song and write one.</p>
        )}
      </div>
      <form onSubmit={submit} className="shrink-0 border-t border-ink p-4 bg-sheet">
        <label htmlFor="studio-comment" className="label">Comment at <span className="font-mono num"><TimeCode engine={engine} /></span></label>
        <div className="flex gap-2">
          <input id="studio-comment" className="field" value={text} maxLength={500} autoComplete="off" aria-invalid={!!error} aria-describedby={error ? "studio-comment-error" : undefined} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="btn" disabled={busy || !text.trim()}>{busy ? "Adding…" : "Add"}</button>
        </div>
        {error && <p id="studio-comment-error" role="alert" className="error">{error}</p>}
      </form>
    </>
  );
}

// Chat between the members of the song. It is saved, so members who open the song later can read it.
function Chat({ messages, me, live, nameOf, onSend }: { messages: ChatMessage[]; me: string; live: boolean; nameOf: (userId: string) => string; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);

  // The newest message stays in view
  useEffect(() => { list.current?.scrollTo(0, list.current.scrollHeight); }, [messages.length]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSend(text.trim());
      setText("");
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div ref={list} className="flex-1 min-h-0 overflow-y-auto" aria-live="polite">
        {messages.length ? (
          <ol>
            {messages.map((message) => (
              <li key={message.id} className="px-5 py-3 border-b border-rule">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-medium truncate">{message.userId === me ? "You" : nameOf(message.userId)}</span>
                  <span className="mono num text-muted shrink-0">{hourMinute(message.timestamp)}</span>
                </p>
                <p className="mt-0.5 break-words">{message.text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-5 py-6 text-muted">No messages yet. Write to the members of this song. Messages are saved for everyone in it.</p>
        )}
      </div>
      <form onSubmit={submit} className="shrink-0 border-t border-ink p-4 bg-sheet">
        <label htmlFor="studio-chat" className="label">Message to the members</label>
        <div className="flex gap-2">
          <input id="studio-chat" className="field" value={text} maxLength={1000} autoComplete="off" aria-invalid={!!error} aria-describedby={error ? "studio-chat-error" : !live ? "studio-chat-hint" : undefined} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="btn" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send"}</button>
        </div>
        {error ? <p id="studio-chat-error" role="alert" className="error">{error}</p> : !live && <p id="studio-chat-hint" className="hint">You are not connected right now. Messages are saved, and the other members see them when they reload.</p>}
      </form>
    </>
  );
}

// The panel beside the sheet, for the mixer, comments and chat. On a phone it opens over the whole screen.
export function SidePanel({ open, tab, unread, engine, comments, messages, me, live, nameOf, mixer, onTab, onClose, onComment, onChat }: {
  open: boolean;
  tab: PanelTab;
  // Chat messages that arrived while chat was out of view
  unread: number;
  engine: Engine;
  comments: StudioComment[];
  messages: ChatMessage[];
  me: string;
  live: boolean;
  nameOf: (userId: string) => string;
  // The mixer, drawn by the studio
  mixer: React.ReactNode;
  onTab: (tab: PanelTab) => void;
  onClose: () => void;
  onComment: (text: string, at: number) => Promise<void>;
  onChat: (text: string) => Promise<void>;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) close.current?.focus(); }, [open]);

  const tabs: { key: PanelTab; label: string }[] = [{ key: "mix", label: "Mix" }, { key: "comments", label: "Comments" }, { key: "chat", label: "Chat" }];

  return (
    <aside aria-label="Mixer, comments and chat" className={`${open ? "max-lg:fixed max-lg:inset-0 max-lg:z-50 flex" : "hidden lg:flex"} flex-col min-h-0 lg:w-[22rem] lg:shrink-0 lg:border-l border-rule bg-paper`}>
      <div className="shrink-0 flex items-stretch border-b border-ink h-12">
        {tabs.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={tab === key} className={`flex items-center gap-2 px-4 border-b-2 -mb-px transition-colors ${tab === key ? "border-ink font-medium" : "border-transparent text-muted hover:text-ink"}`} onClick={() => onTab(key)}>
            {label}
            {key === "comments" && comments.length > 0 && <span className="mono num text-muted">{comments.length}</span>}
            {key === "chat" && unread > 0 && <span className="count" aria-label={`${unread} new`}>{unread}</span>}
          </button>
        ))}
        <button ref={close} type="button" className="icon-btn lg:hidden ml-auto mr-1 self-center" aria-label="Close the panel" onClick={onClose}><X size={20} /></button>
      </div>
      {tab === "mix" ? mixer : tab === "comments"
        ? <Comments engine={engine} comments={comments} nameOf={nameOf} onAdd={onComment} />
        : <Chat messages={messages} me={me} live={live} nameOf={nameOf} onSend={onChat} />}
    </aside>
  );
}
