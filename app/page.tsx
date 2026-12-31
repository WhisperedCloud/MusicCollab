import Link from "next/link";
import { HowItWorks } from "@/components/home/HowItWorks";
import PublicNav, { PublicFooter } from "@/components/PublicNav";
import { HeroSheet } from "@/components/home/HeroSheet";
import { Included, Promises } from "@/components/home/Included";

// Every line on this page comes from PROJECT.md. There are no clients yet, so there are no quotes, logos or numbers.
// The gap between the parts that exist and the one that does not
const STOPS: [string, string][] = [["The guitar is recorded.", "Recorded"], ["The words are written.", "Written"], ["The singer does not exist yet.", "Open"]];
// Short answers, all on the page: nothing to open
const QUESTIONS: { group: string; items: [string, string][] }[] = [
  { group: "Getting started", items: [
    ["Do I need a finished song?", "No. Upload what you have, even one part."],
    ["Do I need to install anything?", "No. Recording and editing happen in your browser."],
    ["What does it cost?", "The Free plan lets you start songs, join songs and publish. A Pro plan is planned; its price is not set."],
  ] },
  { group: "Your song", items: [
    ["Who can hear my unfinished song?", "The members of the project. You choose them. A song is open to others only after you publish it."],
    ["I do not write songs. Can I join?", "Yes. Add your skills and samples to your profile, then ask to join a song that needs you."],
    ["What can I record with?", "Your microphone, or upload audio you recorded elsewhere."],
  ] },
  { group: "The product", items: [
    ["Is it a real studio or a simple recorder?", "A mixer channel for every track, editing with undo, a click and a tuner. It works with recorded audio; it has no virtual instruments yet."],
    ["Is CollabMusic new?", "Yes. You would be among its first musicians, so the community is small for now and the product is still being built."],
    ["What is not built yet?", "Email notifications, profile pages you can open without an account, invite links, earlier versions of a song, and paid plans."],
  ] },
];
// What happens after the button, in order
const NEXT: [string, string, string][] = [["Create your account", "An email and a password. It takes a minute.", "Now"], ["Make your profile", "Your skills, your genres, a sample of how you sound.", "Next"], ["Start your song", "Upload what you have and say which part is missing.", "Then"]];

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
            <p className="t-lead text-muted mt-6 max-w-[34rem]">Two halves of one job. Everything shown here is in the product today.</p>
            <Included />
          </div>
        </section>

        <section className="rule-top">
          <div className="page section">
            <h2 className="t-h2">Three things you can count on</h2>
            <Promises />
          </div>
        </section>

        {/* When there are real musicians to quote, their words go here as one more ruled section. Nothing else needs to change. */}

        <section className="rule-top">
          <div className="page section">
            <h2 className="t-h2">Questions</h2>
            <p className="t-lead text-muted mt-6 max-w-[34rem]">Short answers, all on the page.</p>
            <div className="grid12 gap-y-12 mt-10 md:mt-14">
              {QUESTIONS.map(({ group, items }, g) => (
                <section key={group} aria-labelledby={`questions-${g}`} className="col-span-4 md:col-span-12 lg:col-span-4">
                  <h3 id={`questions-${g}`} className="mono text-muted pb-3 border-b border-ink font-sans">{group}</h3>
                  <dl>
                    {items.map(([question, answer]) => (
                      <div key={question} className="py-6 border-b border-rule">
                        <dt className="font-serif text-[1.3125rem] leading-snug tracking-[-0.01em]">{question}</dt>
                        <dd className="text-muted mt-2.5">{answer}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </div>
        </section>

        <section className="rule-top">
          <div className="page section grid12 gap-y-12 items-start">
            <div className="col-span-4 md:col-span-12 lg:col-span-6">
              <p className="mono open">Your first song · Free plan</p>
              <h2 className="t-display mt-6">Your part is open.</h2>
              <p className="t-lead text-muted mt-6 max-w-[26rem]">Create a free account and start your first song.</p>
              <p className="mt-9"><Link href="/join" className="btn btn-lg max-sm:w-full">Start a song, free</Link></p>
            </div>
            <div className="col-span-4 md:col-span-12 lg:col-span-5 lg:col-start-8">
              <h3 className="mono text-muted pb-3 border-b border-ink font-sans">What happens next</h3>
              <ol>
                {NEXT.map(([step, text, when], i) => (
                  <li key={step} className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-5 border-b ${i === 0 ? "border-dashed !border-record" : "border-rule"}`}>
                    <span aria-hidden className={`mono num ${i === 0 ? "text-record" : "text-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
                    <span><span className={`block font-serif text-[1.3125rem] leading-snug tracking-[-0.01em] ${i === 0 ? "text-record" : ""}`}>{step}</span><span className="block text-muted mt-1.5">{text}</span></span>
                    <span className={`mono ${i === 0 ? "text-record" : "text-muted"}`}>{when}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
