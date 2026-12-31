import Link from "next/link";

// The heading above one part of a page, with an optional link to the full list
export function SectionHead({ title, note, href, linkLabel }: { title: string; note?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3 border-b border-rule-strong">
      <h2 className="t-h3">{title}</h2>
      {note && <p className="mono text-muted num">{note}</p>}
      {href && linkLabel && <Link href={href} className="link t-small inline-flex items-center min-h-11 -my-3">{linkLabel}</Link>}
    </div>
  );
}
