"use client";

import Link from "next/link";
import { Avatar, Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { useCommunity, type Person } from "@/lib/community";
import { timeAgo } from "@/lib/format";

// One item of GET /community/conversations: the other person and the latest message
interface Conversation {
  person: Person;
  text: string;
  createdAt: string;
  unread: number;
}

// One conversation as a ruled row. The whole row opens it.
function ConversationRow({ conversation, index }: { conversation: Conversation; index: number }) {
  const { person, text, createdAt, unread } = conversation;
  return (
    <li className="rise border-b border-rule" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <Link href={`/community/messages/${person.userId}`} className="group flex items-center gap-3 py-4 hover:bg-sheet">
        <Avatar name={person.displayName} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`truncate group-hover:underline underline-offset-4 ${unread ? "font-semibold" : "font-medium"}`}>{person.displayName}</span>
            <time dateTime={createdAt} className="mono text-muted shrink-0">{timeAgo(createdAt)}</time>
          </span>
          <span className={`block truncate ${unread ? "text-ink" : "text-muted"}`}>{text}</span>
        </span>
        {unread > 0 && <span className="count num" aria-label={`${unread} unread`}>{unread}</span>}
      </Link>
    </li>
  );
}

// Every private conversation I have, newest first
export default function MessagesPage() {
  const { data, error, loading, reload } = useCommunity<Conversation[]>("/conversations");

  return (
    <>
      <PageHead title="Messages" lead="Private conversations, one to one." />
      {loading ? <Loading /> : error ? <ErrorNote message={error} retry={reload} /> : data && data.length > 0 ? (
        <ul>{data.map((conversation, i) => <ConversationRow key={conversation.person.userId} conversation={conversation} index={i} />)}</ul>
      ) : (
        <Empty title="No conversations yet. Message a musician from their profile.">
          <Link href="/community/people" className="btn">Find a musician</Link>
        </Empty>
      )}
    </>
  );
}
