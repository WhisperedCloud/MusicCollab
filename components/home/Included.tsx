import Link from "next/link";
import { Heart, Play } from "lucide-react";
import { Avatar, Cover, Wave } from "@/components/ui";

/* What is in the product, shown as small pieces of the product itself. Each piece is a picture for the eye only:
   the words under it say the same thing, so the pictures are hidden from screen readers. Every name is an example. */

const row = "flex items-center gap-3 h-11 border-b border-rule last:border-b-0";
const fake = "inline-flex items-center h-7 px-2.5 rounded-[3px] border text-[0.8125rem] font-medium";

function ProfilePiece() {
  return (
    <>
      <div className="flex items-center gap-3 pb-3 border-b border-ink">
        <Avatar name="S" />
        <p className="min-w-0 leading-tight"><span className="block font-medium">A singer</span><span className="block t-small text-muted">Vocals · Film, Pop</span></p>
        <span className={`${fake} ml-auto border-rule-strong bg-sheet`}>Follow</span>
      </div>
      {["Slow take", "High take", "Soft take"].map((name, i) => (
        <div key={name} className={row}>
          <span className="w-7 h-7 shrink-0 inline-flex items-center justify-center border border-ink rounded-[3px]"><Play size={11} fill="currentColor" /></span>
          <span className="w-[4.5rem] shrink-0 t-small truncate">{name}</span>
          <Wave id={`sample ${name}`} count={40} className="h-5 flex-1 text-rule-strong" />
          <span className="mono num text-muted">{["0:42", "0:31", "0:55"][i]}</span>
        </div>
      ))}
    </>
  );
}

function PostPiece() {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-ink"><p className="font-serif text-lg leading-none">Example song</p><p className="mono text-muted">Needs a singer</p></div>
      <div className={row}><span className="w-12 shrink-0 t-small font-medium">Guitar</span><Wave id="post guitar" count={50} className="h-5 flex-1" /></div>
      <div className={`${row} -mx-4 px-4 bg-record-soft`}><span className="w-12 shrink-0 t-small font-medium">Voice</span><span className="flex-1 border-t border-dashed border-record" /><span className="mono text-record">Open</span></div>
      <div className="flex items-center gap-2 pt-3">
        <Avatar name="S" size="sm" />
        <span className="t-small flex-1 min-w-0 truncate">Asked to join</span>
        <span className={`${fake} bg-ink text-paper border-ink`}>Accept</span>
        <span className={`${fake} border-rule-strong bg-sheet max-[380px]:hidden`}>Decline</span>
      </div>
    </>
  );
}

function SongsPiece() {
  return (
    <>
      <div className="flex items-center gap-3 pb-3 border-b border-ink">
        <Cover id="example song" className="w-11 h-11 shrink-0" />
        <p className="min-w-0 leading-tight"><span className="block font-serif text-lg leading-none">Example song</span><span className="block t-small text-muted mt-1">Published · open to anyone with the link</span></p>
      </div>
      <div className={row}><Heart size={15} /><span className="t-small">Like</span><span className="t-small text-muted">· Comment · Copy link</span></div>
      <div className="flex items-start gap-2 pt-3">
        <Avatar name="S" size="sm" />
        <p className="t-small border border-rule bg-paper px-3 py-1.5 rounded-[3px]">Shall we do one more song after this?</p>
      </div>
    </>
  );
}

function TimelinePiece() {
  const clip = "h-7 bg-ink text-paper overflow-hidden flex items-center px-1";
  return (
    <div className="relative">
      <div className="grid grid-cols-4 pb-2 border-b border-ink mono num text-muted">{[1, 2, 3, 4].map((bar) => <span key={bar} className="border-l border-rule pl-1.5">{bar}</span>)}</div>
      <div className={row}><span className={`${clip} w-full`}><Wave id="clip guitar" count={70} className="h-5" /></span></div>
      <div className={`${row} !gap-1`}><span className={`${clip} w-[46%]`}><Wave id="clip drums a" count={30} className="h-5" /></span><span className={`${clip} w-[30%]`}><Wave id="clip drums b" count={20} className="h-5" /></span></div>
      <div className={row}><span className="w-1/4" /><span className="h-7 flex-1 bg-record-soft border border-dashed border-record flex items-center gap-2 px-2 overflow-hidden"><span className="rec-dot shrink-0" /><Wave id="clip voice" count={24} className="h-5 text-record" /></span></div>
      <span className="absolute top-0 h-[10.25rem] left-[58%] w-px bg-ink" />
      <p className="flex items-center justify-between pt-3 mono text-muted"><span>Undo · Split</span><span className="num">Bar 3.2</span></p>
    </div>
  );
}

function MixPiece() {
  const knobs: [string, number, string][] = [["Low", 58, "+2 dB"], ["High", 66, "+3 dB"], ["Reverb", 30, "30%"], ["Volume", 74, "−1.9 dB"]];
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-ink"><p className="font-medium">Voice</p><p className="mono text-muted">Channel 03</p></div>
      {knobs.map(([name, at, value]) => (
        <div key={name} className={`${row} !h-[2.375rem]`}>
          <span className="w-14 shrink-0 t-small">{name}</span>
          <span className="relative flex-1 h-px bg-rule-strong"><span className="absolute top-0 left-0 h-px bg-ink" style={{ width: `${at}%` }} /><span className="absolute -top-[5px] w-[11px] h-[11px] rounded-full bg-ink" style={{ left: `calc(${at}% - 5px)` }} /></span>
          <span className="w-[4.5rem] shrink-0 mono num text-muted text-right whitespace-nowrap">{value}</span>
        </div>
      ))}
    </>
  );
}

function FinishPiece() {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-ink"><p className="font-serif text-lg leading-none">Example song</p><p className="mono text-muted">Credits</p></div>
      {[["You", "Guitar, words"], ["A singer", "Lead vocals"]].map(([name, role]) => (
        <div key={name} className={`${row} justify-between`}><span className="font-medium">{name}</span><span className="mono text-muted">{role}</span></div>
      ))}
      <div className="flex items-center gap-2 pt-3"><span className={`${fake} bg-ink text-paper border-ink`}>Publish</span><span className={`${fake} border-rule-strong bg-sheet`}>Download mix</span></div>
    </>
  );
}

const SIDES = [
  {
    id: "community", side: "Side A", title: "Find the people", href: "/join", link: "Create your profile",
    pieces: [
      { name: "A profile you can hear", text: "Your skills, your genres and three audio samples. Others find you by name, skill and genre.", piece: <ProfilePiece /> },
      { name: "Say what the song needs", text: "Post the missing part. Musicians ask to join, and you accept or decline.", piece: <PostPiece /> },
      { name: "Songs and messages", text: "Every published song gets a page anyone can open. Members talk in private messages.", piece: <SongsPiece /> },
    ],
  },
  {
    id: "studio", side: "Side B", title: "Finish the song", href: "/tools", link: "See every tool and try the mixer",
    pieces: [
      { name: "Record and edit", text: "A click, a count-in and a tuner. Move, trim and split clips on a bar grid, with undo.", piece: <TimelinePiece /> },
      { name: "Mix every track", text: "Tone, compressor, reverb, echo and fades. Reduce noise, or remove a vocal.", piece: <MixPiece /> },
      { name: "Finish together", text: "Changes appear live for everyone. Publish with a credit for every musician.", piece: <FinishPiece /> },
    ],
  },
];

export function Included() {
  return (
    <div className="mt-12 md:mt-16 flex flex-col gap-14 md:gap-20">
      {SIDES.map((half) => (
        <section key={half.id} aria-labelledby={`half-${half.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pb-4 border-b border-ink">
            <h3 id={`half-${half.id}`} className="t-h3"><span className="mono text-muted mr-4 align-middle">{half.side}</span>{half.title}</h3>
            <Link href={half.href} className="link">{half.link}</Link>
          </div>
          <ol className="grid12 gap-y-6 mt-6">
            {half.pieces.map(({ name, text, piece }, i) => (
              <li key={name} className="sheet col-span-4 md:col-span-6 lg:col-span-4 flex flex-col last:md:max-lg:col-span-12">
                <div aria-hidden className="bg-paper border-b border-rule p-4 md:p-5 select-none">
                  <div className="bg-sheet border border-rule-strong p-4 h-[14rem] overflow-hidden">{piece}</div>
                </div>
                <div className="px-5 md:px-6 py-5 grid grid-cols-[2rem_1fr] gap-x-2 items-baseline">
                  <span aria-hidden className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <h4 className="font-medium text-[1.0625rem]">{name}</h4>
                  <p className="text-muted mt-1.5 col-start-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

// Three promises, each with the facts behind it
const PROMISES: { tag: string; title: string; text: string; facts: [string, string][] }[] = [
  { tag: "Cost", title: "Free to start", text: "No card is asked for.", facts: [["Start a song", "Free"], ["Join a song", "Free"], ["Publish a song", "Free"], ["Card details", "Not asked"]] },
  { tag: "Privacy", title: "Private until you publish", text: "You choose who is in the song.", facts: [["You", "Owner"], ["People you accept", "Members"], ["Everyone else", "No access"], ["The published mix", "Open by link"]] },
  { tag: "Setup", title: "Nothing to install", text: "It runs on the computer you already have.", facts: [["Record", "In your browser"], ["Edit and mix", "In your browser"], ["App to download", "None"], ["Plug-ins", "None"]] },
];

export function Promises() {
  return (
    <ol className="grid12 gap-y-6 mt-10 md:mt-14">
      {PROMISES.map(({ tag, title, text, facts }, i) => (
        <li key={title} className={`sheet col-span-4 md:col-span-12 lg:col-span-4 flex flex-col ${i === 0 ? "!border-ink" : ""}`}>
          <p className="flex items-baseline justify-between px-5 md:px-7 py-4 border-b border-ink mono"><span className="num">{String(i + 1).padStart(2, "0")}</span><span className="text-muted">{tag}</span></p>
          <div className="px-5 md:px-7 pt-8 pb-7 lg:min-h-[8.5rem]">
            <h3 className="t-h3">{title}</h3>
            <p className="text-muted mt-3">{text}</p>
          </div>
          <dl className="mt-auto border-t border-rule">
            {facts.map(([what, value]) => (
              <div key={what} className="flex items-baseline justify-between gap-4 px-5 md:px-7 py-3 border-b border-rule last:border-b-0">
                <dt>{what}</dt>
                <dd className="mono text-muted text-right whitespace-nowrap">{value}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ol>
  );
}
