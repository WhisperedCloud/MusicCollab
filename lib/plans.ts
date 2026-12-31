// What each plan includes. Pro is not on sale and has no price yet, so none is shown.
export const PLANS = [
  {
    id: "FREE", name: "Free", summary: "Start a song and find people for it.",
    features: ["Record, edit and mix in the browser", "Join songs that accept you", "Publish to the community", "Three audio samples on your profile"],
  },
  {
    id: "PRO", name: "Pro", summary: "For musicians who want more from the studio.",
    features: ["Everything in Free", "Priority in people search", "Full-quality downloads", "Support by email"],
  },
] as const;
