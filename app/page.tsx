import Link from "next/link";
import { HowItWorks } from "@/components/home/HowItWorks";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { TrackSheet } from "@/components/TrackSheet";

// Every line on this page comes from PROJECT.md. There are no clients yet, so there are no quotes, logos or numbers.
// The two halves of the product, written like the lines of a track sheet: a name, then what it does
const HALVES: { id: string; side: string; title: string; lead: string; rows: [string, string][]; href: string; link: string }[] = [
  {
    id: "community", side: "Side A", title: "Find the people", lead: "A community of musicians, each with a profile you can listen to.",
    rows: [
      ["Profile", "Your skills, your genres and up to three audio samples"],
      ["Search", "Find musicians by name, skill and genre"],
      ["Post", "Say what your song needs: a singer, a drummer, a mix"],
      ["Requests", "Musicians ask to join. You accept or decline"],
      ["Songs", "A feed of what members have published"],
      ["Messages", "Private messages, and a notice when something happens"],
    ],
    href: "/join", link: "Create your profile",
  },
  {
    id: "studio", side: "Side B", title: "Finish the song", lead: "A studio in your browser, shared by everyone in the song.",
    rows: [
      ["Record", "With a click, a count-in and a tuner"],
      ["Edit", "Move, trim, split and duplicate clips on a bar grid, with undo"],
      ["Mix", "A channel for every track: tone, compressor, reverb, echo, fades"],
      ["Clean up", "Reduce noise, and remove vocals with a trained model"],
      ["Together", "Live changes, saved chat and comments on the timeline"],
      ["Finish", "Download the mix, or publish it to the community"],
    ],
    href: "/tools", link: "See every tool and try the mixer",
  },
];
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
          <div className="page section">
            <div className="grid12 gap-y-4 items-end">
              <h2 className="t-h2 col-span-4 md:col-span-8 lg:col-span-7">A community to find people. A studio to finish with them.</h2>
              <p className="text-muted col-span-4 md:col-span-12 lg:col-span-4 lg:col-start-9">Two halves of one job. Everything on both sheets is in the product today.</p>
            </div>
            <div className="grid12 gap-y-8 mt-10 md:mt-14">
              {HALVES.map((half) => (
                <section key={half.id} aria-labelledby={`half-${half.id}`} className="sheet col-span-4 md:col-span-12 lg:col-span-6 flex flex-col">
                  <div className="flex items-baseline justify-between gap-4 px-5 md:px-7 py-4 border-b border-ink">
                    <h3 id={`half-${half.id}`} className="t-h3">{half.title}</h3>
                    <p className="mono text-muted shrink-0">{half.side}</p>
                  </div>
                  <p className="px-5 md:px-7 py-4 text-muted border-b border-rule">{half.lead}</p>
                  <dl>
                    {half.rows.map(([name, does], i) => (
                      <div key={name} className="grid grid-cols-[1.75rem_1fr] sm:grid-cols-[1.75rem_6.5rem_1fr] gap-x-3 gap-y-0.5 items-baseline px-5 md:px-7 py-3.5 border-b border-rule">
                        <span aria-hidden className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
                        <dt className="font-medium">{name}</dt>
                        <dd className="text-muted max-sm:col-start-2">{does}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-auto px-5 md:px-7 py-5"><Link href={half.href} className="link">{half.link}</Link></p>
                </section>
              ))}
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
