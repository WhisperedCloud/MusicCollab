import type { Metadata } from "next";
import { Closing } from "@/components/home/Closing";
import { ToolSheet, type ToolGroup } from "@/components/home/ToolSheet";
import { TryMixer } from "@/components/home/TryMixer";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { SHORTCUTS } from "@/components/studio/types";

export const metadata: Metadata = { title: "The studio · CollabMusic", description: "Record, edit and mix a song in your browser: a mixer for every track, editing with undo, a click, a tuner, noise reduction and vocal removal by a trained model." };

// Every tool on this page is in the studio today. Each line says what it does, in plain words.
const TOOLS: ToolGroup[] = [
  {
    name: "Record", lead: "Play a part over the song.",
    items: [
      ["Record from your microphone", "Recording starts at the playhead and the song plays along, so you hear what you are playing to."],
      ["Click and count-in", "A click on every beat. With it on, one bar is counted in before recording starts."],
      ["Tuner", "Shows the note you play and how far it is from in tune. It also shows that your microphone hears you."],
      ["Upload audio", "Add a part you recorded somewhere else."],
      ["Built-in instruments", "An electric piano, an organ, a bass, a strings pad and a drum kit. Play them on the screen or with your computer's keys, and record a take over the song."],
      ["MIDI keyboards", "Plug in a MIDI keyboard and play the instruments with real keys, soft or hard. Timing can be tidied to the beat."],
      ["No call filters", "Recordings skip the echo and noise filters that browsers use for calls, which cut sustain and low notes."],
    ],
  },
  {
    name: "Edit", lead: "Put every part in the right place.",
    items: [
      ["Move, trim and split", "Drag a clip to move it, drag an edge to trim it, split it at the playhead."],
      ["Duplicate and reverse", "Copy a clip right after itself, or make a backwards copy."],
      ["Several clips on a line", "The halves of a split and the copies of a clip stay on one line and share its mixer channel. Move a clip to another line when you want to."],
      ["Change speed or pitch", "Slow a recording down or speed it up without changing its notes, or move it up or down by up to an octave without changing its length."],
      ["Snap to the grid", "Clips and the playhead land on the bar, the beat or a quarter of a beat."],
      ["Bars, tempo and time signature", "The ruler counts bars. Set the tempo by number or by tapping it."],
      ["Loop", "Repeat one clip or any stretch of the song while you work on it."],
      ["Undo and redo", "Take back the last hundred changes to clips and to the mix."],
      ["Zoom", "Five levels, from the whole song to a single note."],
    ],
  },
  {
    name: "Mix", lead: "A channel for every track.",
    items: [
      ["Volume, pan, mute and solo", "With a level meter on every track and on the whole mix."],
      ["Tone", "Low, mid and high, twelve decibels up or down."],
      ["Compressor", "Evens out loud and quiet notes."],
      ["Drive", "Adds grit, from warm to distorted."],
      ["Reverb and echo", "Put a part in a room. The echo repeats in time with the song."],
      ["Fade in and fade out", "On every clip, drawn on the clip itself."],
      ["Volume line", "Draw volume changes along a clip: click to add a point, drag it up or down. Quieter in the verse, louder in the chorus."],
      ["Normalise", "Sets a clip's volume from its loudest note."],
      ["Limiter", "On the whole mix, so loud parts together do not distort."],
    ],
  },
  {
    name: "Clean up", lead: "Fix a recording without replacing it.",
    items: [
      ["Reduce noise", "Turns down steady hiss and room sound. Notes that ring on are left alone."],
      ["Remove hum", "Cuts the low buzz of mains electricity, at 50 or 60 Hz, and its overtones. The notes next to it are left alone."],
      ["Remove vocals", "A trained model separates the voice from the drums, bass and other instruments, and gives back the instruments. It works on mono and stereo recordings."],
      ["A copy, never a replacement", "Cleaned or changed audio arrives as a new track. The original is untouched."],
    ],
  },
  {
    name: "Together", lead: "Everyone in the song sees the same sheet.",
    items: [
      ["Live changes", "A move, a mute or a turn of a control by one member shows for the others at once."],
      ["Comments on the timeline", "Pin a note to a moment in the song. Click it to jump there."],
      ["Chat", "Saved with the song, so members who open it later can read it."],
    ],
  },
  {
    name: "Finish", lead: "Take the song out of the studio.",
    items: [
      ["Download the mix", "A WAV file of the song exactly as the mixer plays it."],
      ["Publish", "Add the finished song to the community, with a credit for every musician who played on it."],
    ],
  },
];

const NOT_YET = ["Editing single notes after an instrument take", "Loading your own instruments or plug-ins", "Recording several inputs at once", "Changing the tempo part-way through a song"];

// A shortcut drawn as key caps: "Ctrl or ⌘ + Z" is two keys, "← and →" is two keys, "Alt while dragging" is one key and words
function Keys({ text }: { text: string }) {
  const cap = (key: string) => <kbd key={key} className="inline-flex items-center justify-center min-w-8 h-9 px-2 bg-sheet border border-rule-strong border-b-2 border-b-ink rounded-[3px] font-mono text-[0.8125rem] whitespace-nowrap">{key}</kbd>;
  const word = (w: string, i: number) => <span key={`w${i}`} className="t-small text-muted">{w}</span>;
  if (text.includes(" and ")) return <>{text.split(" and ").flatMap((key, i) => (i ? [word("and", i), cap(key)] : [cap(key)]))}</>;
  if (text.includes(" while ")) { const [key, rest] = text.split(" while "); return <>{cap(key)}{word(`while ${rest}`, 0)}</>; }
  return <>{text.split(" + ").flatMap((key, i) => (i ? [word("+", i), cap(key)] : [cap(key)]))}</>;
}

export default function ToolsPage() {
  return (
    <>
      <PublicNav />
      <main id="content" className="flex-1">
        <section className="page grid12 gap-y-8 pt-14 md:pt-24 pb-14 md:pb-20">
          <div className="col-span-4 md:col-span-10 lg:col-span-8">
            <p className="mono text-muted">The studio</p>
            <h1 className="t-display mt-6">Record it, shape it and mix it. In your browser.</h1>
            <p className="t-lead text-muted mt-6 max-w-[36rem]">Finding the musician is half of finishing a song. The other half is the work: recording the part, putting it in place, and making every part sit well with the others. These are the tools for that.</p>
          </div>
        </section>

        <section aria-labelledby="try" className="rule-top">
          <div className="page section">
            <div className="grid12 gap-y-4 items-end">
              <h2 id="try" className="t-h2 col-span-4 md:col-span-7">Try one channel of the mixer</h2>
              <p className="text-muted col-span-4 md:col-span-5">No account needed. Press play, then move a control. This is the same audio code the studio uses on every track.</p>
            </div>
            <div className="mt-10"><TryMixer /></div>
          </div>
        </section>

        <section aria-labelledby="tools" className="rule-top">
          <div className="page section">
            <div className="grid12 gap-y-4 items-end">
              <h2 id="tools" className="t-h2 col-span-4 md:col-span-7">Every tool, in the order you use it</h2>
              <p className="text-muted col-span-4 md:col-span-5">A song goes through six stages. Pick one to see what the studio gives you for it. All of it is in the studio today.</p>
            </div>
            <div className="mt-10"><ToolSheet groups={TOOLS} /></div>
          </div>
        </section>

        <section aria-labelledby="keys" className="rule-top">
          <div className="page section">
            <div className="grid12 gap-y-10 max-md:hidden">
              <div className="col-span-12 lg:col-span-4">
                <h2 id="keys" className="t-h2">Hands on the keyboard</h2>
                <p className="t-lead text-muted mt-3 max-w-[20rem]">Every editing tool has a key, so your hands can stay where they are.</p>
              </div>
              <dl className="col-span-12 lg:col-span-8 grid grid-cols-3 gap-x-6">
                {SHORTCUTS.map(([keys, does]) => (
                  <div key={keys} className="py-5 border-t border-rule">
                    <dt className="flex flex-wrap items-center gap-1.5 min-h-9"><Keys text={keys} /></dt>
                    <dd className="t-small text-muted mt-3">{does}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="grid12 gap-y-5 md:mt-16 md:pt-8 md:border-t md:border-ink">
              <div className="col-span-4 md:col-span-12 lg:col-span-4">
                <h2 id="limits" className="t-h3">Not in the studio yet</h2>
                <p className="t-small text-muted mt-1">Instrument takes are saved as audio, and the studio is new.</p>
              </div>
              <ul aria-labelledby="limits" className="col-span-4 md:col-span-12 lg:col-span-8 flex flex-wrap gap-2 content-start">
                {NOT_YET.map((item) => <li key={item} className="inline-flex items-center min-h-9 px-3 border border-dashed border-rule-strong rounded-[3px] t-small text-muted">{item}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <Closing />
      </main>
      <PublicFooter />
    </>
  );
}
