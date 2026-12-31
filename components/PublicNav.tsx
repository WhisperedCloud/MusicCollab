"use client";

import { useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { useAuth } from "@/lib/context/AuthContext";

// The top bar of the pages people see before they sign in
export default function PublicNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const link = "px-3 min-h-11 inline-flex items-center text-muted hover:text-ink transition-colors";
  const row = "flex items-center min-h-12 border-b border-rule";
  return (
    <header className="sticky top-0 z-30 bg-paper border-b border-rule">
      <div className="page h-16 flex items-center gap-1">
        <Logo className="mr-auto lg:mr-10" />
        <nav aria-label="Main" className="hidden lg:flex items-center mr-auto whitespace-nowrap">
          <Link href="/#how" className={link}>How it works</Link>
          <Link href="/tools" className={link}>The studio</Link>
          <Link href="/plans" className={link}>Plans</Link>
        </nav>
        {user ? <Link href="/community" className="btn max-lg:hidden">Open CollabMusic</Link> : (
          <>
            <Link href="/login" className={`${link} max-lg:hidden`}>Sign in</Link>
            <Link href="/join" className="btn ml-2 max-[400px]:hidden">Start a song</Link>
          </>
        )}
        <button type="button" className="lg:hidden mono min-h-11 px-3 -mr-3" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      </div>
      {open && (
        <nav id="menu" aria-label="Menu" className="lg:hidden page pb-5" onClick={() => setOpen(false)}>
          <Link href="/#how" className={`${row} border-t`}>How it works</Link>
          <Link href="/tools" className={row}>The studio</Link>
          <Link href="/plans" className={row}>Plans</Link>
          {user ? <Link href="/community" className={row}>Open CollabMusic</Link> : <><Link href="/login" className={row}>Sign in</Link><Link href="/join" className="btn w-full mt-4">Start a song</Link></>}
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-ink mt-auto">
      <div className="page py-10 grid12 gap-y-6 md:items-center">
        <div className="col-span-4 md:col-span-6">
          <Logo />
          <p className="text-muted mt-3 max-w-[22rem]">An online community and studio for musicians.</p>
        </div>
        <nav aria-label="Footer" className="col-span-4 md:col-span-6 flex flex-wrap md:justify-end items-center gap-x-6 gap-y-2">
          <Link href="/#how" className="link">How it works</Link>
          <Link href="/tools" className="link">The studio</Link>
          <Link href="/plans" className="link">Plans</Link>
          <Link href="/login" className="link">Sign in</Link>
          <Link href="/join" className="link">Start a song</Link>
        </nav>
      </div>
    </footer>
  );
}
