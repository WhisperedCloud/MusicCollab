"use client";

import { useEffect, useRef, useState } from "react";
import { TrackSheet, type Line } from "@/components/TrackSheet";

// The same example song at each of the four steps. Only the voice line changes.
const BASE: Line[] = [{ part: "Guitar", state: "recorded" }, { part: "Drums", state: "recorded" }];
const STEPS: { title: string; text: string; lines: Line[]; foot: string }[] = [
  { title: "Post your song", text: "Upload what you have and say which part is missing.", lines: [...BASE, { part: "Voice", state: "open", note: "Needs a singer" }], foot: "Posted to the community" },
  { title: "Choose a musician", text: "Musicians answer. Listen to them and pick one.", lines: [...BASE, { part: "Voice", state: "open", note: "Singers answered" }], foot: "You listen, then accept one" },
  { title: "Record together", text: "Everyone records from home, in the browser. Nothing to install.", lines: [...BASE, { part: "Voice", state: "recording" }], foot: "The singer records from home" },
  { title: "Share the song", text: "Publish it for the community to hear.", lines: [...BASE, { part: "Voice", state: "recorded" }], foot: "Published to the community" },
];

// Four steps. On a wide screen one sheet stays in view and changes as you read; on a phone each step carries its own sheet.
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
    }, { rootMargin: "-45% 0px -45% 0px" });
    items.current.forEach((item) => item && watcher.observe(item));
    return () => watcher.disconnect();
  }, []);
  const sheet = (i: number) => <TrackSheet large key={i} title="Example song" meta={`Step ${i + 1} of 4`} lines={STEPS[i].lines} foot={<p className="mono text-muted">{STEPS[i].foot}</p>} />;
  return (
    <div className="grid12 gap-y-10 mt-12 md:mt-16">
      <ol className="col-span-4 md:col-span-12 lg:col-span-5">
        {STEPS.map(({ title, text }, i) => (
          <li key={title} data-step={i} ref={(el) => { items.current[i] = el; }} className={`border-t py-8 lg:py-14 transition-colors duration-500 ${active === i ? "lg:border-ink" : "border-rule"}`}>
            <p className={`mono num ${active === i ? "lg:text-ink" : ""} text-muted`}>{String(i + 1).padStart(2, "0")}</p>
            <h3 className="t-h3 mt-3">{title}</h3>
            <p className="text-muted mt-2 max-w-[26rem]">{text}</p>
            <div className="lg:hidden mt-6">{sheet(i)}</div>
          </li>
        ))}
      </ol>
      <div className="max-lg:hidden lg:col-span-6 lg:col-start-7">
        <div className="sticky top-28" aria-hidden>{sheet(active)}</div>
      </div>
    </div>
  );
}
