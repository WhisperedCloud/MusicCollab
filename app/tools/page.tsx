import type { Metadata } from "next";
import Link from "next/link";
import { TryMixer } from "@/components/home/TryMixer";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { SHORTCUTS } from "@/components/studio/types";

export const metadata: Metadata = { title: "The studio · CollabMusic", description: "Record, edit and mix a song in your browser: a mixer for every track, editing with undo, a click, a tuner, noise reduction and vocal removal by a trained model." };

// Every tool on this page is in the studio today. Each line says what it does, in plain words.
const TOOLS: { name: string; lead: string; items: [string, string][] }[] = [
  {
    name: "Record", lead: "Play a part over the song.",
    items: [
      ["Record from your microphone", "Recording starts at the playhead and the song plays along, so you hear what you are playing to."],
      ["Click and count-in", "A click on every beat. With it on, one bar is counted in before recording starts."],
      ["Tuner", "Shows the note you play and how far it is from in tune. It also shows that your microphone hears you."],
      ["Upload audio", "Add a part you recorded somewhere else."],
      ["No call filters", "Recordings skip the echo and noise filters that browsers use for calls, which cut sustain and low notes."],
    ],
  },
  {
    name: "Edit", lead: "Put every part in the right place.",
    items: [
      ["Move, trim and split", "Drag a clip to move it, drag an edge to trim it, split it at the playhead."],
      ["Duplicate and reverse", "Copy a clip right after itself, or make a backwards copy."],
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
      ["Normalise", "Sets a clip's volume from its loudest note."],
      ["Limiter", "On the whole mix, so loud parts together do not distort."],
    ],
  },
  {
    name: "Clean up", lead: "Fix a recording without replacing it.",
    items: [
      ["Reduce noise", "Turns down steady hiss and room sound. Notes that ring on are left alone."],
      ["Remove vocals", "A trained model separates the voice from the drums, bass and other instruments, and gives back the instruments. It works on mono and stereo recordings."],
      ["A copy, never a replacement", "The cleaned audio arrives as a new track. The original is untouched."],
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

const NOT_YET = ["Virtual instruments and MIDI", "Changing the speed or pitch of recorded audio", "Volume changes drawn along a clip", "More than one clip on a line", "Removing mains hum"];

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

        {TOOLS.map((group, i) => (
          <section key={group.name} aria-labelledby={`tools-${i}`} className="rule-top">
            <div className="page section grid12 gap-y-8">
              <div className="col-span-4 md:col-span-12 lg:col-span-4">
                <p className="mono num text-muted">{String(i + 1).padStart(2, "0")}</p>
                <h2 id={`tools-${i}`} className="t-h2 mt-3">{group.name}</h2>
                <p className="t-lead text-muted mt-3">{group.lead}</p>
              </div>
              <dl className="col-span-4 md:col-span-12 lg:col-span-7 lg:col-start-6 border-t border-ink">
                {group.items.map(([name, does]) => (
                  <div key={name} className="grid md:grid-cols-[14rem_1fr] gap-x-6 gap-y-1 py-4 border-b border-rule">
                    <dt className="font-medium">{name}</dt>
                    <dd className="text-muted">{does}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ))}

        <section aria-labelledby="keys" className="rule-top max-md:hidden">
          <div className="page section grid12 gap-y-8">
            <div className="col-span-12 lg:col-span-4">
              <h2 id="keys" className="t-h2">Hands on the keyboard</h2>
              <p className="t-lead text-muted mt-3">Every editing tool has a key.</p>
            </div>
            <dl className="col-span-12 lg:col-span-7 lg:col-start-6 border-t border-ink">
              {SHORTCUTS.map(([keys, does]) => (
                <div key={keys} className="grid grid-cols-[14rem_1fr] gap-x-6 py-3 border-b border-rule">
                  <dt className="font-mono text-[0.875rem]">{keys}</dt>
                  <dd className="text-muted">{does}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="limits" className="rule-top">
          <div className="page section grid12 gap-y-8">
            <div className="col-span-4 md:col-span-12 lg:col-span-4">
              <h2 id="limits" className="t-h2">What the studio does not do yet</h2>
              <p className="t-lead text-muted mt-3">It is a studio for recorded audio. It is new, and some things are still missing.</p>
            </div>
            <ul className="col-span-4 md:col-span-12 lg:col-span-7 lg:col-start-6 border-t border-ink">
              {NOT_YET.map((item) => <li key={item} className="py-4 border-b border-rule">{item}</li>)}
            </ul>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section">
            <h2 className="t-h2 max-w-[30rem]">Start a song and open the studio.</h2>
            <p className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link href="/join" className="btn btn-lg">Start a song, free</Link>
              <Link href="/#how" className="link">See how it works</Link>
            </p>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
