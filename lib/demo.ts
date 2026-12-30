import type { Part } from "@/lib/band";
import { INSTRUMENT_COLOR } from "@/lib/instruments";

// The example band on the home page
export const BAND: { part: Part; name: string; plays: string; city: string; color: string }[] = [
  { part: "guitar", name: "Ravi", plays: "Guitar", city: "Pune", color: INSTRUMENT_COLOR.Guitar },
  { part: "piano", name: "Kabir", plays: "Piano", city: "Kochi", color: INSTRUMENT_COLOR.Piano },
  { part: "drums", name: "Arjun", plays: "Drums", city: "Delhi", color: INSTRUMENT_COLOR.Drums },
  { part: "tabla", name: "Dev", plays: "Tabla", city: "Mysuru", color: INSTRUMENT_COLOR.Tabla },
  { part: "vocals", name: "Meera", plays: "Voice", city: "Chennai", color: INSTRUMENT_COLOR.Vocals },
];

// The example singers a visitor can choose from. The order matches the playing styles in lib/band.ts.
export const SINGERS = [
  { name: "Meera", city: "Chennai", style: "Low and warm", says: "I can do a soft, low take on the melody." },
  { name: "Asha", city: "Kolkata", style: "High and clear", says: "I hear a bright line over the chorus." },
  { name: "Zoya", city: "Lucknow", style: "Long, slow notes", says: "Let me try long, held notes on this." },
];

// Example songs that are looking for someone, for the home page
export const CALLS: { song: string; need: string; by: string }[] = [
  { song: "Night Walk", need: "a guitar player", by: "Kabir" },
  { song: "Paper Boats", need: "a singer", by: "Ravi" },
  { song: "Long Way Home", need: "a drummer", by: "Meera" },
];
