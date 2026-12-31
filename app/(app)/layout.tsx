"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import Logo from "@/components/Logo";
import ProtectedRoute from "@/components/ProtectedRoute";
import { apiJson } from "@/lib/api";
import { COUNTS_CHANGED, type Counts } from "@/lib/community";
import { useAuth } from "@/lib/context/AuthContext";

const LINKS: { href: string; label: string; count?: keyof Counts }[] = [
  { href: "/community", label: "Home" },
  { href: "/dashboard", label: "Your songs" },
  { href: "/community/collabs", label: "Collaborations", count: "requests" },
  { href: "/community/people", label: "People" },
  { href: "/community/songs", label: "Published songs" },
  { href: "/community/messages", label: "Messages", count: "messages" },
  { href: "/community/notifications", label: "Notifications", count: "notifications" },
  { href: "/community/profile", label: "Your profile" },
];

// The frame around every signed-in page: a rail of links on the left, or a menu on a phone
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    const load = () => apiJson<Counts>("/community/counts").then(setCounts, () => {});
    load();
    window.addEventListener(COUNTS_CHANGED, load);
    return () => window.removeEventListener(COUNTS_CHANGED, load);
  }, [path]);

  const links = (
    <ul>
      {LINKS.map(({ href, label, count }) => {
        const here = href === "/community" ? path === href : path.startsWith(href);
        const n = count && counts ? counts[count] : 0;
        return (
          <li key={href}>
            <Link href={href} aria-current={here ? "page" : undefined} onClick={() => setOpen(false)} className={`flex items-center justify-between gap-3 min-h-11 px-3 border-l-2 transition-colors ${here ? "border-ink font-medium" : "border-transparent text-muted hover:text-ink"}`}>
              {label}
              {n > 0 && <span className="count" aria-label={`${n} new`}>{n}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <ProtectedRoute>
      <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <header className="lg:hidden sticky top-0 z-30 bg-paper border-b border-rule h-14 px-5 flex items-center justify-between">
          <Logo href="/community" />
          <button type="button" className="icon-btn -mr-2" aria-expanded={open} aria-label={open ? "Close the menu" : "Open the menu"} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
        </header>
        <aside className={`${open ? "fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto" : "max-lg:hidden"} bg-paper lg:sticky lg:top-0 lg:h-dvh lg:border-r border-rule flex flex-col px-5 lg:px-4 py-5`}>
          <Logo href="/community" className="max-lg:hidden px-3 mb-8" />
          <Link href="/dashboard?new=1" onClick={() => setOpen(false)} className="btn mb-6">Start a song</Link>
          <nav aria-label="Main">{links}</nav>
          <div className="mt-auto pt-6 flex flex-col items-start">
            <Link href="/plans" className="px-3 min-h-11 inline-flex items-center text-muted hover:text-ink">Plans</Link>
            <button type="button" onClick={logout} className="px-3 min-h-11 inline-flex items-center text-muted hover:text-ink">Sign out</button>
          </div>
        </aside>
        <main id="content" className="min-w-0 px-5 md:px-10 py-8 md:py-12"><div className="max-w-[60rem] mx-auto">{children}</div></main>
      </div>
    </ProtectedRoute>
  );
}
