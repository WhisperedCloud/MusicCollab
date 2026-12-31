"use client";

import { useState } from "react";

const QUESTIONS: [string, string][] = [
  ["Do I need a finished song?", "No. Upload what you have, even one part."],
  ["What does it cost?", "It is free to start. The Free plan lets you start songs, join songs and publish. A Pro plan is planned; its price is not set."],
  ["Who can hear my unfinished song?", "Only its members, and you choose them. A song is open to others only after you publish it."],
  ["I do not write songs. Can I join?", "Yes. Add your skills and samples to your profile, then ask to join a song that needs you."],
  ["Is it a real studio or a simple recorder?", "A real studio: a mixer channel for every track, editing with undo, a click and a tuner. You can record your own playing or play one of the built-in instruments."],
];

// Five questions on one sheet. One answer is open at a time; the first is open from the start.
export function Questions() {
  const [open, setOpen] = useState(0);
  return (
    <div className="sheet mt-10 md:mt-14">
      <div className="flex items-baseline justify-between gap-4 px-5 md:px-8 py-4 border-b border-ink">
        <p className="font-serif text-[1.3125rem] tracking-[-0.015em]">Before you start</p>
        <p className="mono text-muted whitespace-nowrap">5 questions</p>
      </div>
      <ul>
        {QUESTIONS.map(([question, answer], i) => {
          const on = open === i;
          return (
            <li key={question} className="border-b border-rule last:border-b-0">
              <h3>
                <button type="button" id={`question-${i}`} aria-expanded={on} aria-controls={`answer-${i}`} onClick={() => setOpen(on ? -1 : i)} className="w-full grid grid-cols-[2.25rem_minmax(0,1fr)_1.5rem] items-baseline gap-x-3 px-5 md:px-8 py-5 text-left hover:bg-ink/[0.03] transition-colors">
                  <span aria-hidden className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium text-[1.0625rem]">{question}</span>
                  <span aria-hidden className="mono text-right">{on ? "−" : "+"}</span>
                </button>
              </h3>
              <div id={`answer-${i}`} role="region" aria-labelledby={`question-${i}`} hidden={!on} className="px-5 md:px-8 pb-6 pl-[calc(1.25rem+3rem)] md:pl-[calc(2rem+3rem)] pr-12 rise">
                <p className="text-muted max-w-[40rem]">{answer}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
