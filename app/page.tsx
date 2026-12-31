import Link from "next/link";
import { HowItWorks } from "@/components/home/HowItWorks";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { HeroSheet } from "@/components/home/HeroSheet";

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
      ["Songs", "Every published song has a page anyone can open"],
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
      ["Finish", "Download the mix, or publish it with every musician credited"],
    ],
    href: "/tools", link: "See every tool and try the mixer",
  },
];
const PROMISES = [
  ["Free to start", "Starting a song, joining one and publishing cost nothing. No card is asked for."],
  ["Private until you publish", "Only the people you accept can open your song or change it."],
  ["Nothing to install", "Record, edit and mix in your browser, on the computer you already have."],
];
// The gap between the parts that exist and the one that does not
const STOPS: [string, string][] = [["The guitar is recorded.", "Recorded"], ["The words are written.", "Written"], ["The singer does not exist yet.", "Open"]];
const QUESTIONS = [
  ["Do I need a finished song?", "No. Upload what you have, even one part."],
  ["Do I need to install anything?", "No. Recording and editing happen in your browser."],
  ["What does it cost?", "The Free plan lets you start songs, join songs and publish. A Pro plan is planned; its price is not set."],
  ["Who can hear my unfinished song?", "The members of the project. You choose them. A song is open to others only after you publish it."],
  ["I do not write songs. Can I join?", "Yes. Add your skills and samples to your profile, then ask to join a song that needs you."],
  ["What can I record with?", "Your microphone, or upload audio you recorded elsewhere."],
  ["Is CollabMusic new?", "Yes. You would be among its first musicians, so the community is small for now and the product is still being built."],
  ["What is not built yet?", "Email notifications, profile pages you can open without an account, invite links, earlier versions of a song, and paid plans."],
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
            <HeroSheet />
          </figure>
        </section>

        <section className="rule-top">
          <div className="page section">
            <p className="mono text-muted">Why this exists</p>
            <h2 className="t-h2 mt-5 max-w-[34rem]">Most songs stop in the same place.</h2>
            <ol className="mt-10 md:mt-14 border-t border-ink">
              {STOPS.map(([line, state], i) => {
                const open = i === STOPS.length - 1;
                return (
                  <li key={line} className={`grid12 items-baseline gap-y-1 py-6 md:py-7 border-b ${open ? "border-dashed !border-record text-record" : "border-rule"}`}>
                    <span className={`mono num col-span-4 md:col-span-1 ${open ? "" : "text-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
                    <span className="t-h3 col-span-3 md:col-span-9">{line}</span>
                    <span className={`mono col-span-1 md:col-span-2 justify-self-end ${open ? "" : "text-muted"}`}>{state}</span>
                  </li>
                );
              })}
            </ol>
            <p className="t-lead text-muted mt-10 max-w-[34rem]">CollabMusic is for singers, players, songwriters and producers who do not have a band near them. It helps you find that person, then gives you both a studio.</p>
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
            <h2 className="t-h2 max-w-[40rem]">A community to find people. A studio to finish with them.</h2>
            <p className="t-lead text-muted mt-6 max-w-[34rem]">Two halves of one job. Everything on both sheets is in the product today.</p>
            {/* Both sheets share one set of rows, so line 03 on one sits level with line 03 on the other */}
            <div className="grid lg:grid-cols-2 lg:gap-x-6 mt-10 md:mt-14">
              {HALVES.map((half, h) => (
                <section key={half.id} aria-labelledby={`half-${half.id}`} className={`sheet grid grid-rows-subgrid row-span-9 gap-y-0 ${h ? "max-lg:mt-8" : ""}`}>
                  <div className="flex items-baseline justify-between gap-4 px-5 md:px-7 py-4 border-b border-ink">
                    <h3 id={`half-${half.id}`} className="t-h3">{half.title}</h3>
                    <p className="mono text-muted shrink-0">{half.side}</p>
                  </div>
                  <p className="px-5 md:px-7 py-4 text-muted border-b border-rule">{half.lead}</p>
                  <dl className="contents">
                    {half.rows.map(([name, does], i) => (
                      <div key={name} className="grid grid-cols-[1.75rem_1fr] sm:grid-cols-[1.75rem_6.5rem_1fr] gap-x-3 gap-y-0.5 items-baseline content-start px-5 md:px-7 py-3.5 border-b border-rule">
                        <span aria-hidden className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
                        <dt className="font-medium">{name}</dt>
                        <dd className="text-muted max-sm:col-start-2">{does}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="px-5 md:px-7 py-5"><Link href={half.href} className="link">{half.link}</Link></p>
                </section>
              ))}
            </div>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section">
            <h2 className="t-h2">Three things you can count on</h2>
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
