import { Wave } from "@/components/ui";

export type Line = { part: string; state: "recorded" | "open" | "recording" | "blank"; note?: string };

// A song as the sheet a studio keeps for it: one ruled line for each part.
// A recorded part shows its sound. An open part is an empty line, in red.
export function TrackSheet({ title, meta, lines, foot, className = "" }: { title: string; meta?: string; lines: Line[]; foot?: React.ReactNode; className?: string }) {
  return (
    <div className={`sheet ${className}`}>
      <div className="flex items-baseline justify-between gap-4 px-4 md:px-6 py-3.5 border-b border-ink">
        <p className="font-serif text-[1.3125rem] tracking-[-0.015em] truncate">{title}</p>
        {meta && <p className="mono text-muted whitespace-nowrap">{meta}</p>}
      </div>
      <ol>
        {lines.map(({ part, state, note }, i) => (
          <li key={`${part}${i}`} className={`grid grid-cols-[1.75rem_4.5rem_minmax(0,1fr)] md:grid-cols-[2.25rem_6rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 md:px-6 h-[3.75rem] border-b border-rule last:border-b-0 ${state === "open" ? "bg-record-soft" : ""}`}>
            <span className="mono num text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span className={`font-medium truncate ${state === "blank" ? "text-muted" : ""}`}>{part}</span>
            {state === "recorded" && <Wave id={`${title} ${part}`} className="h-7 draw" />}
            {state === "recording" && <span className="flex items-center gap-3 min-w-0"><Wave id={`${title} ${part}`} count={34} className="h-7 text-record draw" /><span className="rec-dot shrink-0" /><span className="mono text-record md:hidden">Recording</span></span>}
            {state === "open" && <span className="flex items-center gap-3 min-w-0"><span className="flex-1 min-w-3 h-px border-t border-dashed border-record" /><span className="mono text-record truncate md:hidden">{note ?? "Open"}</span></span>}
            {state === "blank" && <span className="h-px bg-rule" />}
            <span className={`mono whitespace-nowrap max-md:hidden ${state === "open" || state === "recording" ? "text-record" : "text-muted"}`}>{note ?? (state === "recorded" ? "Recorded" : state === "open" ? "Open" : state === "recording" ? "Recording" : "")}</span>
          </li>
        ))}
      </ol>
      {foot && <div className="px-4 md:px-6 py-3.5 border-t border-ink">{foot}</div>}
    </div>
  );
}
