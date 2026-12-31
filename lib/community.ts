"use client";

import { useCallback, useEffect, useState } from "react";
import { apiJson } from "@/lib/api";

export const INSTRUMENTS = [
  "Vocals", "Guitar", "Bass", "Drums", "Piano", "Keyboard", "Violin", "Flute", "Saxophone",
  "Tabla", "Veena", "DJ", "Producer", "Songwriter", "Mixing", "Mastering",
];

export const GENRES = [
  "Pop", "Rock", "Hip-Hop", "R&B", "Electronic", "Lo-fi", "Jazz", "Classical", "Carnatic",
  "Hindustani", "Film", "Folk", "Indie", "Metal", "Devotional", "Ambient",
];

export interface Person {
  userId: string;
  displayName: string;
  instruments: string[];
  genres: string[];
}

export interface Profile extends Person {
  bio: string;
  samples?: ProfileSample[];
}

// One musician's part in a published song
export interface SongCredit {
  role: string;
  user: Person;
}

export interface Song {
  id: string;
  title: string;
  description: string;
  genre: string | null;
  url: string;
  createdAt: string;
  author: Person;
  credits: SongCredit[];
  likes: { userId: string }[];
  _count: { likes: number; comments: number };
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong");

// Tells the menu to refresh its unread and request counts
export const COUNTS_CHANGED = "community-counts-changed";
export const refreshCounts = () => window.dispatchEvent(new Event(COUNTS_CHANGED));

// Loads data from the community API, and again whenever the path changes or reload() is called.
export function useCommunity<T>(path: string) {
  const [state, setState] = useState<{ path?: string; data?: T; error?: string }>({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    apiJson<T>(`/community${path}`).then(
      (data) => current && setState({ path, data }),
      (error) => current && setState({ path, error: errorText(error) })
    );
    return () => { current = false; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, loading: state.path !== path, reload };
}

// ---- Notifications, home feed, profile samples and plans ----

export interface ProfileSample {
  id: string;
  title: string;
  fileUrl: string;
  createdAt: string;
}

export type NotificationType =
  | "JOIN_REQUEST" | "REQUEST_ACCEPTED" | "REQUEST_DECLINED" | "SONG_LIKE" | "SONG_COMMENT" | "FOLLOW" | "SONG_CREDIT";

export interface Notification {
  id: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  actor: Person;
  postId: string | null;
  postTitle: string | null;
  songId: string | null;
  songTitle: string | null;
  projectId: string | null;
}

// GET /community/notifications
export interface NotificationList {
  items: Notification[];
  unread: number;
}

// One item of GET /community/posts and of the feed
export interface CollabPost {
  id: string;
  authorId: string;
  projectId: string;
  title: string;
  description: string;
  roles: string[];
  genres: string[];
  isOpen: boolean;
  createdAt: string;
  author: Person;
  // My own request to join this post, if I sent one
  requests: { status: string }[];
}

// GET /community/feed
export interface Feed {
  songs: Song[];
  posts: CollabPost[];
  people: (Profile & { createdAt: string })[];
}

// GET /community/plan
export interface PlanInfo {
  plan: "FREE" | "PRO";
  usage: { projects: number; songs: number; samples: number };
}

// GET /community/counts
export interface Counts {
  messages: number;
  requests: number;
  notifications: number;
}
