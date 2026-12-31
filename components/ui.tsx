import Link from "next/link";
import type { Person } from "@/lib/community";
import { catalogue, shape } from "@/lib/instruments";

/* Shared pieces for every page. The classes they use (.btn, .btn-quiet, .btn-danger, .btn-sm, .btn-lg, .link, .icon-btn,
   .label, .field, .hint, .error, .sheet, .tag, .chip, .open-line, .count, .mono, .t-h2, .t-h3, .t-lead, .t-small, .rec-dot)
   are defined in app/globals.css. Colours: paper, sheet, ink, muted, rule, rule-strong, record, record-soft. */

// A recording, drawn as thin bars. It is cut off at the edge, never squeezed.
export function Wave({ id, count = 90, className = "" }: { id: string; count?: number; className?: string }) {
  return (
    <span className={`block overflow-hidden ${className}`}>
      <svg aria-hidden width={count * 5} height="32" viewBox={`0 0 ${count * 5} 32`} className="h-full w-auto max-w-none">
        <path d={shape(id, count).map((h, i) => { const y = 1.5 + h * 13; return `M${i * 5 + 2} ${(16 - y).toFixed(1)}v${(y * 2).toFixed(1)}`; }).join("")} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

// A person, as their first letter in a ruled circle
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-8 h-8 text-sm", md: "w-10 h-10 text-base", lg: "w-16 h-16 text-2xl" };
  return <span aria-hidden className={`${sizes[size]} rounded-full shrink-0 grid place-items-center border border-rule-strong bg-sheet font-serif uppercase`}>{(name || "?")[0]}</span>;
}

export function PersonLink({ person, detail }: { person: Person; detail?: string }) {
  return (
    <Link href={`/community/people/${person.userId}`} className="inline-flex items-center gap-2.5 min-w-0 max-w-full group">
      <Avatar name={person.displayName} size="sm" />
      <span className="min-w-0 leading-tight">
        <span className="block font-medium truncate group-hover:underline underline-offset-4">{person.displayName}</span>
        {detail && <span className="block t-small text-muted truncate">{detail}</span>}
      </span>
    </Link>
  );
}

// A song's cover is its label: a catalogue number over its sound, as on a tape box
export function Cover({ id, className = "" }: { id: string; className?: string }) {
  return (
    <span aria-hidden className={`relative flex flex-col justify-between overflow-hidden bg-sheet border border-rule-strong p-1.5 ${className}`}>
      <span className="mono !text-[0.5625rem] !tracking-[0.06em] text-muted truncate">{catalogue(id)}</span>
      <Wave id={id} count={40} className="h-1/2 text-ink" />
    </span>
  );
}

export function Tags({ items }: { items: string[] }) {
  if (!items.length) return null;
  return <span className="flex flex-wrap gap-1.5">{items.map((item) => <span key={item} className="tag">{item}</span>)}</span>;
}

// A set of choices that can each be switched on or off
export function ChipSelect({ options, value, onChange, label }: { options: readonly string[]; value: string[]; onChange: (next: string[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option);
        return <button key={option} type="button" aria-pressed={on} className="chip" onClick={() => onChange(on ? value.filter((v) => v !== option) : [...value, option])}>{option}</button>;
      })}
    </div>
  );
}

// The top of an app page: title, one line under it, and the page's main action
export function PageHead({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-6 mb-8 border-b border-ink">
      <div className="min-w-0">
        <h1 className="t-h2">{title}</h1>
        {lead && <p className="text-muted mt-2 max-w-[38rem]">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

// Shown where a list has nothing in it yet
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="border border-dashed border-rule-strong px-6 py-10 text-center">
      <p className="t-h3">{title}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <p role="status" className="mono text-muted py-10">{label}</p>;
}

export function ErrorNote({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <p role="alert" className="border border-record bg-record-soft text-record px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <span>{message}</span>
      {retry && <button type="button" className="link font-medium" onClick={retry}>Try again</button>}
    </p>
  );
}
