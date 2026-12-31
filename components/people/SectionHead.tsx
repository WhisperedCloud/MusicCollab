import Link from "next/link";

// The heading above one part of a page: what it is, a line that explains it, and an optional link or controls on the right
export function SectionHead({ title, lead, note, href, linkLabel, children }: { title: string; lead?: string; note?: string; href?: string; linkLabel?: string; children?: React.ReactNode }) {
  return (
    <div className="pb-4 border-b border-rule-strong flex flex-col md:flex-row md:items-end md:justify-between gap-x-10 gap-y-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="t-h3">{title}</h2>
          {note && <p className="mono text-muted num">{note}</p>}
        </div>
        {lead && <p className="t-small text-muted mt-1 max-w-[34rem]">{lead}</p>}
      </div>
      {(children || (href && linkLabel)) && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-x-6 gap-y-3 shrink-0">
          {children}
          {href && linkLabel && <Link href={href} className="link t-small inline-flex items-center min-h-11 whitespace-nowrap">{linkLabel}</Link>}
        </div>
      )}
    </div>
  );
}
