import Link from "next/link";
import { HowItWorks } from "@/components/home/HowItWorks";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { TrackSheet } from "@/components/TrackSheet";

// Every line on this page comes from PROJECT.md. There are no clients yet, so there are no quotes, logos or numbers.
const COMMUNITY = ["Profiles with up to three audio samples", "Search by name, skill and genre", "Posts that say what a song needs", "Requests you accept or decline", "A feed of published songs", "Private messages", "Notifications"];
const STUDIO = ["Record with a click, a count-in and a tuner", "Move, trim, split and duplicate clips on a bar grid", "A mixer channel for every track: tone, compressor, reverb, echo, fades", "Undo, redo and loop", "Reduce noise and remove vocals", "Live changes, saved chat and timed comments", "Download the mix or publish it"];
const PROMISES = [
  ["Your project is members only", "Only people you accept can open or change it."],
  ["Free to start", "Start songs, join songs and publish on the Free plan."],
  ["Nothing to install", "The studio runs in your browser."],
];
const NOT_YET = ["Credits for every musician on a published song", "Email notifications", "Password reset", "Song and profile pages you can open without an account", "Invite links", "Earlier versions of a song", "Paid plans"];
const QUESTIONS = [
  ["Do I need a finished song?", "No. Upload what you have, even one part."],
  ["Do I need to install anything?", "No. Recording and editing happen in your browser."],
  ["What does it cost?", "The Free plan lets you start songs, join songs and publish. A Pro plan is planned; its price is not set."],
  ["Who can hear my unfinished song?", "The members of the project. You choose them."],
  ["I do not write songs. Can I join?", "Yes. Add your skills and samples to your profile, then ask to join a song that needs you."],
  ["What can I record with?", "Your microphone, or upload audio you recorded elsewhere."],
  ["Is it a real studio or a simple recorder?", "It has a mixer channel for every track, editing with undo, a click and a tuner. It works with recorded audio; it has no virtual instruments yet."],
];

function List({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <h3 className="mono text-muted pb-3 border-b border-ink">{label}</h3>
      <ul>{items.map((item) => <li key={item} className="py-3 border-b border-rule">{item}</li>)}</ul>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <PublicNav />
      <main id="content" className="flex-1">
        <section className="page grid12 items-start gap-y-14 pt-14 md:pt-24 pb-20 md:pb-32">
          <div className="col-span-4 md:col-span-10 lg:col-span-6">
            <p className="mono text-muted rise">A community and studio for musicians</p>
            <h1 className="t-display mt-6 rise" style={{ "--i": 1 } as React.CSSProperties}>Find the musician your song is missing.</h1>
            <p className="t-lead text-muted mt-6 max-w-[31rem] rise" style={{ "--i": 2 } as React.CSSProperties}>CollabMusic is an online community and studio for musicians. Post your unfinished song, choose who plays the missing part, then record, edit and mix it together in your browser.</p>
            <p className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4 rise" style={{ "--i": 3 } as React.CSSProperties}>
              <Link href="/join" className="btn btn-lg">Start a song, free</Link>
              <Link href="#how" className="link">See how it works</Link>
            </p>
          </div>
          <figure className="col-span-4 md:col-span-12 lg:col-span-6 lg:mt-14 rise" style={{ "--i": 4 } as React.CSSProperties}>
            <TrackSheet title="Example song" meta="92 BPM" lines={[{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }, { part: "Voice", state: "open", note: "Needs a singer" }, { part: "Bass", state: "blank" }]} />
            <figcaption className="mono text-muted mt-3">Example of a song in progress</figcaption>
          </figure>
        </section>

        <section className="rule-top">
          <div className="page section grid12 gap-y-6">
            <h2 className="mono text-muted col-span-4 md:col-span-3 md:pt-3">Why this exists</h2>
            <div className="col-span-4 md:col-span-9">
              <p className="serif t-h2 max-w-[44rem]">Most songs stop in the same place. The guitar is recorded. The words are written. The singer, or the drummer, <span className="open">does not exist yet.</span></p>
              <p className="t-lead text-muted mt-8 max-w-[34rem]">CollabMusic is for singers, players, songwriters and producers who do not have a band near them.</p>
            </div>
          </div>
        </section>

        <section id="how" className="rule-top">
          <div className="page section">
            <h2 className="t-h2 max-w-[34rem]">From an unfinished song to a published one</h2>
            <HowItWorks />
          </div>
        </section>

        <section id="included" className="rule-top">
          <div className="page section grid12 gap-y-12">
            <h2 className="t-h2 col-span-4 md:col-span-12 lg:col-span-4">A community to find people. A studio to finish with them.</h2>
            <div className="col-span-4 md:col-span-6 lg:col-span-4 lg:col-start-6"><List label="Community" items={COMMUNITY} /></div>
            <div className="col-span-4 md:col-span-6 lg:col-span-3">
              <List label="Studio" items={STUDIO} />
              <p className="mt-5"><Link href="/tools" className="link">See every tool and try the mixer</Link></p>
            </div>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section">
            <h2 className="t-h2">Three things we can promise today</h2>
            <ol className="mt-10 md:mt-14 border-t border-ink">
              {PROMISES.map(([title, text], i) => (
                <li key={title} className="grid12 items-baseline gap-y-1 py-6 md:py-7 border-b border-rule">
                  <span className="mono num text-muted col-span-4 md:col-span-1">{String(i + 1).padStart(2, "0")}</span>
                  <span className="t-h3 col-span-4 md:col-span-5">{title}</span>
                  <span className="text-muted col-span-4 md:col-span-6">{text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* When there are real musicians to quote, their words go here as one more ruled section. Nothing else needs to change. */}

        <section className="rule-top">
          <div className="page section grid12 gap-y-10">
            <div className="col-span-4 md:col-span-12 lg:col-span-5">
              <h2 className="t-h2">CollabMusic is new</h2>
              <p className="t-lead text-muted mt-6 max-w-[28rem]">You would be among its first musicians. That means a small community for now, and a product that is still being built.</p>
            </div>
            <div className="col-span-4 md:col-span-12 lg:col-span-6 lg:col-start-7">
              <h3 className="mono text-muted pb-3 border-b border-ink">Not here yet</h3>
              <ul>{NOT_YET.map((item) => <li key={item} className="py-3 border-b border-rule">{item}</li>)}</ul>
              <p className="t-small text-muted mt-4">We will update this list as each one arrives.</p>
            </div>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section grid12 gap-y-8">
            <h2 className="t-h2 col-span-4 md:col-span-4">Questions</h2>
            <div className="col-span-4 md:col-span-8 border-t border-ink">
              {QUESTIONS.map(([question, answer]) => (
                <details key={question} className="group border-b border-rule">
                  <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-6 py-5 font-medium">{question}<span aria-hidden className="mono text-muted group-open:hidden">Show</span><span aria-hidden className="mono text-muted hidden group-open:inline">Hide</span></summary>
                  <p className="text-muted pb-6 max-w-[36rem]">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section grid12">
            <div className="sheet col-span-4 md:col-span-10 md:col-start-2">
              <p className="flex items-baseline justify-between gap-4 px-5 md:px-8 py-4 border-b border-ink"><span className="font-serif text-[1.3125rem]">Your first song</span><span className="mono text-muted">Free plan</span></p>
              <div className="bg-record-soft px-5 md:px-8 py-12 md:py-16 grid12 items-center gap-y-8">
                <div className="col-span-4 md:col-span-8">
                  <p className="mono open">01 · Open</p>
                  <h2 className="t-h2 mt-4">Your part is open.</h2>
                  <p className="t-lead text-muted mt-3">Create a free account and start your first song.</p>
                </div>
                <p className="col-span-4 md:col-span-4 md:justify-self-end"><Link href="/join" className="btn btn-lg max-md:w-full">Start a song, free</Link></p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
