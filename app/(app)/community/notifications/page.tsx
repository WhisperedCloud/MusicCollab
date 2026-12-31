"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Avatar, Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { apiJson } from "@/lib/api";
import { refreshCounts, useCommunity, type Notification, type NotificationList } from "@/lib/community";
import { timeAgo } from "@/lib/format";

// What a notification says after the person's name, and where its link goes
function describe(n: Notification): { text: string; href: string; action: string } {
  const post = n.postTitle ? `“${n.postTitle}”` : "a post that is no longer here";
  const song = n.songTitle ? `“${n.songTitle}”` : "a song that is no longer here";
  switch (n.type) {
    case "JOIN_REQUEST":
      return { text: `asked to join your song, from your post ${post}.`, href: "/community/collabs", action: "See the request" };
    case "REQUEST_ACCEPTED":
      return n.projectId
        ? { text: `accepted your request to join ${post}.`, href: `/studio/${n.projectId}`, action: "Open the song" }
        : { text: `accepted your request to join ${post}.`, href: "/community/collabs", action: "See collaborations" };
    case "REQUEST_DECLINED":
      return { text: `declined your request to join ${post}.`, href: "/community/collabs", action: "See other posts" };
    case "SONG_LIKE":
      return { text: `liked your song ${song}.`, href: "/community/songs", action: "See published songs" };
    case "SONG_COMMENT":
      return { text: `commented on your song ${song}.`, href: "/community/songs", action: "Read the comments" };
    case "SONG_CREDIT":
      return { text: `credited you on the song ${song}.`, href: "/community/songs", action: "See published songs" };
    case "FOLLOW":
      return { text: "now follows you.", href: `/community/people/${n.actor.userId}`, action: "See their profile" };
  }
}

// One notification as a plain sentence, with a link to the right place
function NotificationRow({ notification, index }: { notification: Notification; index: number }) {
  const { text, href, action } = describe(notification);
  const { actor } = notification;
  return (
    <li className="rise py-4 border-b border-rule flex items-start gap-3" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <Avatar name={actor.displayName} />
      <div className="min-w-0 flex-1 md:flex md:items-start md:justify-between md:gap-6">
        <div className="min-w-0">
          <p className="break-words">
            <Link href={`/community/people/${actor.userId}`} className="font-medium hover:underline underline-offset-4">{actor.displayName}</Link> {text}
          </p>
          <p className="mono text-muted mt-1.5">
            {!notification.read && <span className="text-ink">New · </span>}
            <time dateTime={notification.createdAt}>{timeAgo(notification.createdAt)}</time>
          </p>
        </div>
        <Link href={href} className="link inline-flex items-center min-h-11 md:min-h-0 md:mt-0.5 shrink-0">{action}</Link>
      </div>
    </li>
  );
}

// Requests, likes, comments and new followers. Opening the page marks them as read.
export default function NotificationsPage() {
  const { data, error, loading, reload } = useCommunity<NotificationList>("/notifications");
  const marked = useRef(false);
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (unread === 0 || marked.current) return;
    marked.current = true;
    // The rows keep their "New" mark until the page is opened again
    apiJson("/community/notifications/read", "POST").then(refreshCounts, () => { marked.current = false; });
  }, [unread]);

  return (
    <>
      <PageHead title="Notifications" lead="Requests, likes, comments, credits and new followers." />
      {loading ? <Loading /> : error ? <ErrorNote message={error} retry={reload} /> : data && data.items.length > 0 ? (
        <ul>{data.items.map((notification, i) => <NotificationRow key={notification.id} notification={notification} index={i} />)}</ul>
      ) : (
        <Empty title="Nothing new." />
      )}
    </>
  );
}
