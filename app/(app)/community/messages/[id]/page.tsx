"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Send } from "lucide-react";
import { ErrorNote, Loading, PersonLink } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { errorText, refreshCounts, type Person } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";
import { timeAgo } from "@/lib/format";

const POLL_MS = 5000;

interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
}

// GET /community/messages/:userId
interface Conversation {
  person: Person;
  messages: Message[];
}

// One message: mine on the right in ink, theirs on the left on paper
function MessageRow({ message, mine, name }: { message: Message; mine: boolean; name: string }) {
  return (
    <li className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <p className={`max-w-[85%] md:max-w-[70%] px-3.5 py-2.5 rounded-[3px] border whitespace-pre-line break-words ${mine ? "bg-ink text-paper border-ink" : "bg-sheet border-rule-strong"}`}>
        <span className="sr-only">{mine ? "You: " : `${name}: `}</span>
        {message.text}
      </p>
      <time dateTime={message.createdAt} className="mono text-muted mt-1">{timeAgo(message.createdAt)}</time>
    </li>
  );
}

// The form at the bottom of a conversation
function SendForm({ userId, name, onSent }: { userId: string; name: string; onSent: (message: Message) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setNote("");
    if (!text.trim()) return setError("Write a message first.");
    setBusy(true);
    setError("");
    try {
      onSent(await apiJson<Message>(`/community/messages/${userId}`, "POST", { text }));
      setText("");
      setNote("Sent.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="pt-4">
      <label htmlFor="message-text" className="label">Message to {name}</label>
      <div className="flex gap-2">
        <input id="message-text" className="field" autoComplete="off" value={text} maxLength={2000} aria-invalid={!!error} aria-describedby={error ? "message-error" : undefined} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn max-sm:px-0 max-sm:w-11 shrink-0" disabled={busy} aria-label={busy ? "Sending…" : "Send"}>
          <Send size={16} className="sm:hidden" />
          <span className="max-sm:hidden">{busy ? "Sending…" : "Send"}</span>
        </button>
      </div>
      {error && <p id="message-error" role="alert" className="error">{error}</p>}
      <p role="status" className="hint min-h-5">{note}</p>
    </form>
  );
}

// One private conversation. It checks for new messages every few seconds while the page is in view.
export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [state, setState] = useState<{ id?: string; data?: Conversation; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const newest = useRef<string | undefined>(undefined);

  useEffect(() => {
    let current = true;
    newest.current = undefined;
    const load = () => apiJson<Conversation>(`/community/messages/${id}`).then(
      (data) => {
        if (!current) return;
        setState({ id, data });
        // Opening the conversation marks its messages as read, so the menu count may have changed
        const last = data.messages.at(-1)?.id;
        if (last !== newest.current) {
          newest.current = last;
          refreshCounts();
        }
      },
      // A failed check keeps the messages already on screen
      (error) => current && setState((now) => (now.id === id && now.data ? now : { id, error: errorText(error) }))
    );
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    return () => { current = false; window.clearInterval(timer); };
  }, [id, attempt]);

  const data = state.id === id ? state.data : undefined;
  const error = state.id === id ? state.error : undefined;
  const lastId = data?.messages.at(-1)?.id;

  // Keep the newest message in view
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lastId]);

  const added = (message: Message) => setState((now) => (now.data ? { ...now, data: { ...now.data, messages: [...now.data.messages, message] } } : now));

  return (
    <>
      <header className="pb-4 border-b border-ink">
        <Link href="/community/messages" className="link mono">All messages</Link>
        <h1 className="sr-only">{data ? `Messages with ${data.person.displayName}` : "Messages"}</h1>
        {data && <div className="mt-4"><PersonLink person={data.person} detail={data.person.instruments.join(", ") || undefined} /></div>}
      </header>

      {error ? <div className="mt-6"><ErrorNote message={error} retry={() => { setState({}); setAttempt((n) => n + 1); }} /></div> : !data ? <Loading /> : (
        <>
          <div ref={box} tabIndex={0} role="log" aria-label={`Messages with ${data.person.displayName}`} className="h-[min(58dvh,34rem)] overflow-y-auto border-b border-rule py-5 pr-1">
            {data.messages.length === 0 ? <p className="text-muted">No messages yet. Write the first one.</p> : (
              <ul className="flex flex-col gap-4">
                {data.messages.map((message) => <MessageRow key={message.id} message={message} mine={message.senderId === user?.id} name={data.person.displayName} />)}
              </ul>
            )}
          </div>
          <SendForm userId={id} name={data.person.displayName} onSent={added} />
        </>
      )}
    </>
  );
}
