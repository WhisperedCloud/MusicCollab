// EXAMPLE plans. The prices and limits below are placeholders for the owner to decide; nothing here is enforced or charged yet.
export const PLANS = [
  {
    id: "FREE", name: "Free", price: "₹0", period: "for ever", summary: "Everything you need to start a song and find people for it.",
    features: ["Create projects and record in the browser", "Join any song that accepts you", "Post what your song needs", "Publish songs to the community", "Profile with 3 audio samples"],
  },
  {
    id: "PRO", name: "Pro", price: "₹399", period: "a month", summary: "For musicians who work on several songs at once.",
    features: ["Everything in Free", "Vocal removal and noise reduction on every track", "Priority place in people search", "Download mixes in full quality", "Support by email"],
  },
] as const;
