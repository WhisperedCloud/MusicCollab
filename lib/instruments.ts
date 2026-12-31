export const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

// Numbers between 0 and 1 that are always the same for the same ID. Used to draw a recording as a waveform.
export const shape = (id: string, count: number) => {
  let seed = hash(id) || 1;
  return Array.from({ length: count }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swell = 0.55 + 0.45 * Math.sin((i / count) * Math.PI * (2 + (hash(id) % 3)));
    // Rounded, so the server and the browser always draw exactly the same bars
    return Math.round(Math.max(0.12, (seed / 4294967296) * swell) * 100) / 100;
  });
};

// A catalogue number that always belongs to the same song, as on a tape box
export const catalogue = (id: string) => `CM-${(hash(id) % 10000).toString().padStart(4, "0")}`;
