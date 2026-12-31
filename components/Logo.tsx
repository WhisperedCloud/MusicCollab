import Link from "next/link";

// A track sheet with three lines. The last one is still open.
export function Mark({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M2 6h20M2 12h20" stroke="currentColor" strokeWidth="2" />
      <path d="M2 18h20" stroke="var(--record)" strokeWidth="2" strokeDasharray="4 2.5" />
    </svg>
  );
}

export default function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 font-serif text-[1.3125rem] tracking-[-0.02em] ${className}`}>
      <Mark /> CollabMusic
    </Link>
  );
}
