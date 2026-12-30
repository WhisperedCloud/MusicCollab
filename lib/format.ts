import { SERVER_URL } from "@/lib/api";
import type { Song } from "@/lib/community";
import type { TrackInfo } from "@/lib/player";

export const shortDate = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function timeAgo(date: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 60 * 24 * 7) return `${Math.round(minutes / 1440)} d ago`;
  return shortDate(date);
}

export const songTrack = (song: Song): TrackInfo => ({ id: song.id, src: `${SERVER_URL}${song.url}`, title: song.title, artist: song.author.displayName, href: `/community/people/${song.author.userId}` });
