"use client";

import { create } from "zustand";

export interface TrackInfo {
  id: string;
  src: string;
  title: string;
  artist?: string;
  href?: string;
}

interface PlayerState {
  track: TrackInfo | null;
  playing: boolean;
  time: number;
  duration: number;
  failed: boolean;
  toggle: (track: TrackInfo) => void;
  seek: (time: number) => void;
  close: () => void;
}

// One audio element for the whole app, so a song keeps playing from page to page
let audio: HTMLAudioElement | null = null;

export const usePlayer = create<PlayerState>((set, get) => {
  const element = () => {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = "metadata";
    audio.addEventListener("timeupdate", () => set({ time: audio!.currentTime }));
    audio.addEventListener("loadedmetadata", () => set({ duration: Number.isFinite(audio!.duration) ? audio!.duration : 0 }));
    audio.addEventListener("play", () => set({ playing: true }));
    audio.addEventListener("pause", () => set({ playing: false }));
    audio.addEventListener("error", () => get().track && set({ failed: true, playing: false }));
    return audio;
  };

  return {
    track: null,
    playing: false,
    time: 0,
    duration: 0,
    failed: false,
    toggle: (track) => {
      const el = element();
      if (get().track?.id !== track.id) {
        el.src = track.src;
        set({ track, time: 0, duration: 0, failed: false });
      } else if (!el.paused) {
        el.pause();
        return;
      }
      // The browser refusing to start can simply be retried; loading problems arrive as an error event
      el.play().catch(() => {});
    },
    seek: (time) => {
      if (audio) audio.currentTime = time;
      set({ time });
    },
    close: () => {
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      set({ track: null, playing: false, time: 0, duration: 0, failed: false });
    },
  };
});

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
