// The shapes the studio works with. They follow server/prisma/schema.prisma and server/routes/projects.ts.

export interface Track {
  id: string;
  name: string;
  url: string;
  volume: number;
  offset: number;
  duration: number | null;
  trimStart: number;
  trimEnd: number | null;
  color: string;
  projectId: string;
  isMuted: boolean;
  // Left to right, from -1 to 1
  pan: number;
  // Seconds the clip takes to come in and to go out
  fadeIn: number;
  fadeOut: number;
  // Tone, in decibels from -12 to 12
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  // Amounts from 0 to 1
  compressor: number;
  distortion: number;
  reverb: number;
  delay: number;
}

// The parts of a track a member can change
export type TrackUpdate = Partial<Omit<Track, "id" | "url" | "color" | "projectId">>;

// A track with nothing done to its sound
export const FLAT = { pan: 0, fadeIn: 0, fadeOut: 0, eqLow: 0, eqMid: 0, eqHigh: 0, compressor: 0, distortion: 0, reverb: 0, delay: 0 } satisfies TrackUpdate;
export type MixKey = keyof typeof FLAT;

export interface Member {
  id: string;
  userId: string;
  role: string;
}

export interface StudioComment {
  id: string;
  userId: string;
  timestamp: number;
  text: string;
}

export interface Project {
  id: string;
  title: string;
  bpm: number;
  timeSignature: string;
  ownerId: string;
  updatedAt: string;
  tracks: Track[];
  comments: StudioComment[];
  members: Member[];
}

export interface ChatMessage {
  id: string;
  userId: string;
  text: string;
  timestamp: string;
}

export interface Loop { start: number; end: number }

// What the studio knows about one audio file: still loading, ready to draw and play, or unreadable
export type ClipAudio = { status: "ready"; duration: number; peaks: number[] } | { status: "error" };
export type AudioMap = Record<string, ClipAudio | undefined>;

// The timeline's scale: how wide one second can be drawn, and how many waveform points one second has
export const ZOOMS = [6, 12, 24, 48, 96];
export const PPS = 24;
export const PEAKS_PER_SECOND = 40;

// The song's beat grid, from its tempo and time signature
export interface Grid { beat: number; beatsPerBar: number; bar: number }
export function gridOf(bpm: number, timeSignature: string): Grid {
  const [top, bottom] = timeSignature.split("/").map(Number);
  const beat = (60 / (bpm || 120)) * (bottom === 8 ? 0.5 : 1);
  const beatsPerBar = top || 4;
  return { beat, beatsPerBar, bar: beat * beatsPerBar };
}

export type Snap = "off" | "bar" | "beat" | "quarter";
export const SNAPS: { key: Snap; label: string }[] = [{ key: "off", label: "Off" }, { key: "bar", label: "Bar" }, { key: "beat", label: "Beat" }, { key: "quarter", label: "1/4 beat" }];
export const snapStep = (snap: Snap, grid: Grid) => (snap === "bar" ? grid.bar : snap === "beat" ? grid.beat : snap === "quarter" ? grid.beat / 4 : 0);
// Moves a moment to the nearest line of the grid
export const snapTo = (seconds: number, step: number) => (step > 0 ? Math.round(seconds / step) * step : seconds);

// A moment as bar and beat: 5.3 is the third beat of bar five
export const barBeat = (seconds: number, grid: Grid) => {
  const beats = Math.floor(Math.max(0, seconds) / grid.beat + 1e-6);
  return `${Math.floor(beats / grid.beatsPerBar) + 1}.${(beats % grid.beatsPerBar) + 1}`;
};

// A fader's level in decibels, as a musician reads it
export const decibels = (volume: number) => (volume <= 0.001 ? "−∞ dB" : `${volume >= 1 ? "+" : "−"}${Math.abs(20 * Math.log10(volume)).toFixed(1)} dB`);

// The part of the audio file a clip plays, in seconds of that file
export function clipSpan(track: Pick<Track, "trimStart" | "trimEnd" | "duration">, fileLength?: number) {
  const full = fileLength ?? track.duration ?? track.trimEnd ?? 0;
  const end = Math.min(track.trimEnd ?? full, full);
  const start = Math.min(track.trimStart, end);
  return { start, end, length: end - start };
}

// Where the last clip ends: the length of the song
export const songLength = (tracks: Track[], lengthOf: (url: string) => number | undefined) =>
  tracks.reduce((max, track) => Math.max(max, track.offset + clipSpan(track, lengthOf(track.url)).length), 0);

// A moment in the song, to a tenth of a second: 1:04.5
export const timecode = (seconds: number) => {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  return `${Math.floor(tenths / 600)}:${Math.floor((tenths % 600) / 10).toString().padStart(2, "0")}.${tenths % 10}`;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

// The studio's keyboard shortcuts, for the settings window and the public tools page
export const SHORTCUTS: [string, string][] = [
  ["Space", "Play or pause"],
  ["Home", "Back to the start"],
  ["S", "Split the selected clip at the playhead"],
  ["Ctrl or ⌘ + D", "Duplicate the selected clip"],
  ["Ctrl or ⌘ + Z", "Undo"],
  ["Shift + Ctrl or ⌘ + Z", "Redo"],
  ["M", "Mute the selected track"],
  ["L", "Loop on or off"],
  ["K", "Click on or off"],
  ["+ and −", "Zoom in and out"],
  ["← and →", "Move or trim the clip that has focus"],
  ["Alt while dragging", "Move freely, off the grid"],
];
