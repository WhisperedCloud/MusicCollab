// Demo accounts for checking the product by hand. They exist only after `node scripts/demo-accounts.mjs` has been run,
// and the sign-in page offers them only when NEXT_PUBLIC_DEMO=1 is set. Keep both off for a real launch.
// The same list is in scripts/demo-accounts.mjs.
export const DEMO_ON = process.env.NEXT_PUBLIC_DEMO === "1";
export const DEMO_PASSWORD = "demo-song-1";
export const DEMO_ACCOUNTS = [
  { name: "Asha", email: "asha@demo.collabmusic.test", about: "Guitarist. Owns a song with a request waiting." },
  { name: "Bharat", email: "bharat@demo.collabmusic.test", about: "Singer. A member of Asha's song, credited on a published one." },
  { name: "Dev", email: "dev@demo.collabmusic.test", about: "Drummer. Has asked to join and is waiting for an answer." },
];
