// Makes three demo musicians with a song, a post, a request, a published song with credits, a message and a comment,
// so every screen has something to look at. For checking by hand on your own computer: do not run it on a live site.
// Run it with the server on:  node scripts/demo-accounts.mjs
// The same accounts are listed in lib/demo.ts.
const API = (process.env.SERVER_URL ?? "http://localhost:4000") + "/api";
const PASSWORD = "demo-song-1";
const PEOPLE = [
  { key: "asha", displayName: "Asha", bio: "I write on guitar and never finish the vocals.", instruments: ["Guitar", "Songwriter"], genres: ["Indie", "Folk"] },
  { key: "bharat", displayName: "Bharat", bio: "Singer. Happy to record from home.", instruments: ["Vocals"], genres: ["Film", "Pop"] },
  { key: "dev", displayName: "Dev", bio: "Drums and tabla.", instruments: ["Drums", "Tabla"], genres: ["Rock", "Hindustani"] },
];

const call = async (method, path, user, body) => {
  const form = body instanceof FormData;
  const response = await fetch(API + path, { method, headers: { ...(user && { authorization: `Bearer ${user.token}` }), ...(body && !form && { "content-type": "application/json" }) }, body: body ? (form ? body : JSON.stringify(body)) : undefined });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${data?.error ?? ""}`);
  return data;
};

// A short piece of sound made from plain notes, so the demo needs no audio files
const RATE = 44100;
const wav = (seconds, voice) => {
  const samples = new Int16Array(Math.floor(seconds * RATE));
  for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-1, Math.min(1, voice(i / RATE))) * 32767 * 0.6;
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + samples.length * 2, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(samples.length * 2, 40);
  return new Blob([head, Buffer.from(samples.buffer)], { type: "audio/wav" });
};
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
// One chord every two seconds, each note plucked and left to ring
const guitar = (t) => CHORDS[Math.floor(t / 2) % 4].reduce((sum, note, n) => { const since = (t % 2) - n * 0.06; return since < 0 ? sum : sum + Math.sin(2 * Math.PI * hz(note) * since) * Math.exp(-since * 2.2) * 0.3; }, 0);
const bass = (t) => { const since = t % 1; return Math.sin(2 * Math.PI * hz(CHORDS[Math.floor(t / 2) % 4][0] - 12) * t) * Math.exp(-since * 3) * 0.7; };
const TUNE = [69, 72, 71, 67, 69, 64, 67, 69];
const voice = (t) => { const since = t % 1; return Math.sin(2 * Math.PI * hz(TUNE[Math.floor(t) % 8]) * t + Math.sin(2 * Math.PI * 5 * t) * 0.4) * Math.min(1, since * 12) * Math.exp(-since * 1.2) * 0.5; };
const file = (name, blob) => new File([blob], name, { type: "audio/wav" });

const track = (user, projectId, name, blob) => { const form = new FormData(); form.append("projectId", projectId); form.append("name", name); form.append("file", file(`${name}.wav`, blob)); return call("POST", "/tracks/upload", user, form); };

const users = {};
for (const person of PEOPLE) {
  const email = `${person.key}@demo.collabmusic.test`;
  try {
    users[person.key] = await call("POST", "/auth/register", null, { email, password: PASSWORD });
  } catch {
    console.log("The demo accounts are already there. Nothing was changed.");
    console.log(PEOPLE.map((p) => `  ${p.key}@demo.collabmusic.test  /  ${PASSWORD}`).join("\n"));
    process.exit(0);
  }
  await call("PUT", "/community/profile", users[person.key], person);
}
const { asha, bharat, dev } = users;

// A song still in progress: Bharat has joined, Dev is waiting for an answer
const night = await call("POST", "/projects", asha, { title: "Night Train", bpm: 120 });
await track(asha, night.id, "Guitar", wav(16, guitar));
await track(asha, night.id, "Bass", wav(16, bass));
const post = await call("POST", "/community/posts", asha, { projectId: night.id, title: "Night Train needs a singer and a drummer", description: "Guitar and bass are down. Slow, late-night feel.", roles: ["Vocals", "Drums"], genres: ["Indie"] });
const joined = await call("POST", `/community/posts/${post.id}/requests`, bharat, { message: "I can sing this. Listen to my profile." });
await call("PATCH", `/community/requests/${joined.id}`, asha, { status: "accepted" });
await call("POST", `/community/posts/${post.id}/requests`, dev, { message: "I would keep the drums very light on this one." });
await call("POST", `/projects/${night.id}/chat`, asha, { text: "Welcome. The verse starts at bar 5." });
await call("POST", `/projects/${night.id}/chat`, bharat, { text: "Got it. I will record a first take tonight." });

// A finished song, published with a credit for each of them
const boats = await call("POST", "/projects", asha, { title: "Paper Boats", bpm: 120 });
await track(asha, boats.id, "Guitar", wav(16, guitar));
const boatsPost = await call("POST", "/community/posts", asha, { projectId: boats.id, title: "Paper Boats needs a voice", roles: ["Vocals"], genres: ["Folk"] });
const boatsJoin = await call("POST", `/community/posts/${boatsPost.id}/requests`, bharat, {});
await call("PATCH", `/community/requests/${boatsJoin.id}`, asha, { status: "accepted" });
await track(bharat, boats.id, "Voice", wav(16, voice));
await call("PATCH", `/community/posts/${boatsPost.id}`, asha, { isOpen: false });
const song = new FormData();
song.append("file", file("paper-boats.wav", wav(16, (t) => guitar(t) + voice(t))));
song.append("title", "Paper Boats"); song.append("description", "Written in an afternoon, sung a week later from another city."); song.append("genre", "Folk");
song.append("projectId", boats.id); song.append("credits", JSON.stringify([{ userId: asha.user.id, role: "Guitar, words" }, { userId: bharat.user.id, role: "Lead vocals" }]));
const published = await call("POST", "/community/songs", asha, song);

await call("PUT", `/community/people/${asha.user.id}/follow`, bharat);
await call("PUT", `/community/people/${asha.user.id}/follow`, dev);
await call("PUT", `/community/songs/${published.id}/like`, dev);
await call("POST", `/community/songs/${published.id}/comments`, dev, { text: "The second verse is lovely." });
await call("POST", `/community/messages/${asha.user.id}`, bharat, { text: "Shall we do one more song after this?" });

console.log("Demo accounts made. Password for all three: " + PASSWORD);
console.log(PEOPLE.map((p) => `  ${p.key}@demo.collabmusic.test`).join("\n"));
