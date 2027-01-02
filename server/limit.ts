// Counts how often something happened lately, in memory. Used to slow down password guessing.
// The counts are lost when the server restarts, which only ever makes the limit more generous.
export const limiter = (most: number, withinMs: number) => {
  const times = new Map<string, number[]>();
  const recent = (key: string) => (times.get(key) ?? []).filter((time) => time > Date.now() - withinMs);
  return {
    // Whether this key has used up its allowance
    full: (key: string) => recent(key).length >= most,
    count: (key: string) => {
      // The map cannot grow without end, even under a flood from many addresses
      if (times.size > 20000) times.clear();
      times.set(key, [...recent(key), Date.now()]);
    },
    clear: (key: string) => { times.delete(key); },
    minutes: Math.round(withinMs / 60000),
  };
};
