// Every instrument has its own shade of grey, on tracks, tags and people
export const INSTRUMENT_COLOR: Record<string, string> = {
  Vocals: "#5c6068", Guitar: "#8a8f98", Bass: "#74787f", Drums: "#a3a8b0", Piano: "#6a6e76", Keyboard: "#b0b4bb",
  Violin: "#7d828a", Flute: "#bcc0c6", Saxophone: "#94989f", Tabla: "#9da1a8", Veena: "#666a72", DJ: "#84888f",
  Producer: "#aaaeb5", Songwriter: "#8f939a", Mixing: "#b6babf", Mastering: "#70747b",
};
// Text or a waveform drawn on one of those colours
export const inkOn = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 < 112 ? "#ffffff" : "#0b0e12";
};
const PALETTE = Object.values(INSTRUMENT_COLOR);
const PALETTE_NAMES = Object.keys(INSTRUMENT_COLOR);

export const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
export const colorOf = (instrument: string | undefined, fallbackId = "") => (instrument && INSTRUMENT_COLOR[instrument]) || PALETTE[hash(fallbackId) % PALETTE.length];
// A studio track takes its instrument's colour when its name says what it is, otherwise one that always stays the same
const ALSO_CALLED: [RegExp, string][] = [[/voice|vocal|sing/i, "Vocals"], [/keys|synth/i, "Keyboard"], [/beat|percussion/i, "Drums"]];
export const trackColor = (name: string) => {
  const instrument = PALETTE_NAMES.find((n) => name.toLowerCase().includes(n.toLowerCase())) ?? ALSO_CALLED.find(([words]) => words.test(name))?.[1];
  if (instrument) return INSTRUMENT_COLOR[instrument];
  const others = PALETTE.filter((c) => c !== INSTRUMENT_COLOR.Vocals);
  return others[hash(name.replace(/ \(split\)/g, "")) % others.length];
};
// Two colours that always belong to the same ID
export const pairFor = (id: string) => {
  const first = hash(id) % PALETTE.length;
  return [PALETTE[first], PALETTE[(first + 3 + (hash(`${id}b`) % 5)) % PALETTE.length]] as const;
};
// Numbers between 0 and 1 that are always the same for the same ID
export const shape = (id: string, count: number) => {
  let seed = hash(id) || 1;
  return Array.from({ length: count }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swell = 0.55 + 0.45 * Math.sin((i / count) * Math.PI * (2 + (hash(id) % 3)));
    // Rounded, so the server and the browser always draw exactly the same bars
    return Math.round(Math.max(0.12, (seed / 4294967296) * swell) * 100) / 100;
  });
};
