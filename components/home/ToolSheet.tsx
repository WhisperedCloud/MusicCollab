"use client";

import { useEffect, useRef, useState } from "react";

export type ToolGroup = { name: string; lead: string; items: [string, string][] };

// The studio's tools on one sheet, in the order a song is made. Pick a stage to read its tools.
// Left and Right move between stages, Home and End jump to the first and the last.
// On a wide screen the sheet moves to the next stage by itself every few seconds. It waits while the pointer or the
// keyboard is on it or it is out of view, and stops for good once a stage is picked, Pause is pressed, or the
// reader has asked for less motion. On a phone it never moves by itself, because the stages differ in height.
export function ToolSheet({ groups }: { groups: ToolGroup[] }) {
  const [at, setAt] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(false);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  useEffect(() => {
    const ok = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches;
    const start = setTimeout(() => setAuto(ok), 0);
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.5 });
    if (box.current) watcher.observe(box.current);
    return () => { clearTimeout(start); watcher.disconnect(); };
  }, []);

  const onKey = (event: React.KeyboardEvent) => {
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: groups.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = (next + groups.length) % groups.length;
    setAuto(false);
    setAt(to);
    tabs.current[to]?.focus();
  };

  return (
    <div ref={box} className="sheet" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="flex items-baseline justify-between gap-4 px-5 md:px-8 py-4 border-b border-ink">
        <p className="font-serif text-[1.3125rem] tracking-[-0.015em]">From the first take to the finished song</p>
        <p className="mono text-muted num whitespace-nowrap max-sm:hidden flex items-baseline gap-4">
          <span>{total} tools · {groups.length} stages</span>
          <button type="button" className="mono link max-lg:hidden motion-reduce:hidden" aria-pressed={auto} aria-label={auto ? "Stop changing stage automatically" : "Change stage automatically"} onClick={() => setAuto(!auto)}>{auto ? "Pause" : "Play"}</button>
        </p>
      </div>

      <div role="tablist" aria-label="Stages of a song" onKeyDown={onKey} className="grid grid-cols-3 lg:grid-cols-6 border-b border-ink">
        {groups.map((group, i) => (
          <button key={group.name} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`stage-${i}`} aria-selected={at === i} aria-controls={`stage-panel-${i}`} tabIndex={at === i ? 0 : -1} onClick={() => { setAuto(false); setAt(i); }} className={`relative text-left px-5 md:px-8 lg:px-5 xl:px-8 py-4 border-rule max-lg:[&:nth-child(-n+3)]:border-b [&:not(:nth-child(3n))]:border-r lg:[&:not(:last-child)]:border-r transition-colors duration-200 ${at === i ? "bg-ink text-paper" : "hover:bg-paper"}`}>
            <span className={`mono num block ${at === i ? "" : "text-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
            <span className="block font-medium mt-1">{group.name}</span>
            {auto && at === i && <span aria-hidden className="stage-fill absolute left-0 right-0 bottom-0 h-[3px] bg-rule-strong" style={{ animationPlayState: held || !seen ? "paused" : "running" }} onAnimationEnd={() => setAt((i + 1) % groups.length)} />}
          </button>
        ))}
      </div>

      {groups.map((group, i) => (
        <div key={group.name} role="tabpanel" aria-live={auto ? "off" : undefined} id={`stage-panel-${i}`} aria-labelledby={`stage-${i}`} hidden={at !== i} tabIndex={0} className="grid12 gap-y-8 px-5 md:px-8 py-8 md:py-10 lg:min-h-[27rem] content-start">
          <div className="col-span-4 md:col-span-12 lg:col-span-4">
            <h3 className="t-h2 font-serif !font-normal">{group.name}</h3>
            <p className="t-lead text-muted mt-3 max-w-[20rem]">{group.lead}</p>
            <p className="mono text-muted num mt-6">{group.items.length} tools</p>
          </div>
          <dl className="col-span-4 md:col-span-12 lg:col-span-8 grid md:grid-cols-2 gap-x-10 content-start">
            {group.items.map(([name, does]) => (
              <div key={name} className="py-4 border-t border-rule">
                <dt className="font-medium">{name}</dt>
                <dd className="t-small text-muted mt-1">{does}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
