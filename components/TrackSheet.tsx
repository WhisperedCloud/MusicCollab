import { Wave } from "@/components/ui";

// `fresh` marks a part that has only just been recorded: it appears once and does not join the play-through
export type Line = { part: string; state: "recorded" | "open" | "recording" | "blank"; note?: string; fresh?: boolean };

// A song as the sheet a studio keeps for it: one ruled line for each part.
// A recorded part shows its sound. An open part is an empty line, in red.
// With `playing`, the sheet is quietly alive: the lines come in one by one, the recorded parts play through
// again and again, and the dashes of the open line drift, waiting. All of it stops for reduced-motion settings.
export function TrackSheet({ title, meta, lines, foot, playing = false, large = false, className = "" }: { title: string; meta?: string; lines: Line[]; foot?: React.ReactNode; playing?: boolean; large?: boolean; className?: string }) {
  // `large` gives the sheet more room on a wide screen: taller lines, taller sound, a bigger title
  const row = large ? "h-[3.75rem] lg:h-[4.5rem]" : "h-[3.75rem]";
  const wave = large ? "h-7 lg:h-8" : "h-7";
  const pad = large ? "px-4 md:px-6 lg:px-8" : "px-4 md:px-6";
  const edge = large ? "py-3.5 lg:py-4" : "py-3.5";
  return (
    <div className={`sheet ${className}`}>
      <div className={`flex items-baseline justify-between gap-4 ${pad} ${edge} border-b border-ink`}>
        <p className={`font-serif text-[1.3125rem] ${large ? "lg:text-[1.5rem]" : ""} tracking-[-0.015em] truncate`}>{title}</p>
        {meta && <p className="mono text-muted whitespace-nowrap">{meta}</p>}
      </div>
      <ol>
        {lines.map(({ part, state, note, fresh }, i) => (
          <li key={`${part}${i}`} className={`grid grid-cols-[1.75rem_4.5rem_minmax(0,1fr)] md:grid-cols-[2.25rem_6rem_minmax(0,1fr)_auto] items-center gap-x-3 ${large ? "lg:gap-x-4 lg:text-[1.0625rem]" : ""} ${pad} ${row} border-b border-rule last:border-b-0 transition-colors duration-500 ${state === "open" || state === "recording" ? "bg-record-soft" : ""} ${playing ? "rise" : ""}`} style={playing ? ({ "--i": i + 5 } as React.CSSProperties) : undefined}>
            <span className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span className={`font-medium truncate ${state === "blank" ? "text-muted" : ""}`}>{part}</span>
            {state === "recorded" && (playing && !fresh ? (
              <span className={`relative block ${wave} overflow-hidden`}>
                <Wave id={`${title} ${part}`} className={`${wave} text-rule-strong`} />
                <Wave id={`${title} ${part}`} className={`${wave} absolute inset-0 played`} />
              </span>
            ) : <Wave key="fresh" id={`${title} ${part}`} className={`${wave} draw`} />)}
            {state === "recording" && <span className="flex items-center gap-3 min-w-0"><Wave id={`${title} ${part}`} count={playing ? 90 : 34} className={`${wave} text-record ${playing ? "draw-slow" : "draw"}`} /><span className="rec-dot shrink-0" /><span className="mono text-record md:hidden">Recording</span></span>}
            {state === "open" && <span className="flex items-center gap-3 min-w-0"><span className={`flex-1 min-w-3 h-px ${playing ? "dash-drift" : "border-t border-dashed border-record"}`} /><span className="mono text-record truncate md:hidden">{note ?? "Open"}</span></span>}
            {state === "blank" && <span className="h-px bg-rule" />}
            <span key={playing ? `${state}${note}` : undefined} className={`mono whitespace-nowrap max-md:hidden ${playing ? "fade-in" : ""} ${state === "open" || state === "recording" ? "text-record" : "text-muted"}`}>{note ?? (state === "recorded" ? "Recorded" : state === "open" ? "Open" : state === "recording" ? "Recording" : "")}</span>
          </li>
        ))}
      </ol>
      {foot && <div className={`${pad} ${edge} border-t border-ink`}>{foot}</div>}
    </div>
  );
}
