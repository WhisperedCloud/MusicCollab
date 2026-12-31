"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { TrackSheet, type Line } from "@/components/TrackSheet";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/context/AuthContext";
import { DEMO_ACCOUNTS, DEMO_ON, DEMO_PASSWORD } from "@/lib/demo";

// The server's own messages, said plainly
const PLAIN: Record<string, string> = {
  "User already exists": "That email already has an account. Sign in instead.",
  "Invalid credentials": "That email and password do not match.",
};
const EMAIL = /^\S+@\S+\.\S+$/;

// The page drawn as a track sheet. Line 01 is the person at the keyboard: open until they give an email,
// recording while they choose a password, recorded when the form is ready to send.
function sheetLines(join: boolean, email: string, ready: boolean): Line[] {
  const known = EMAIL.test(email.trim());
  const you: Line = !known
    ? { part: "You", state: "open", note: join ? "Open for you" : "Sign in" }
    : { part: email.trim().split("@")[0].slice(0, 14), state: ready ? "recorded" : "recording", note: ready ? "Ready" : undefined, fresh: true };
  const rest: Line[] = (join ? ["A singer?", "A drummer?", "A mix?"] : ["Your songs", "Requests", "Messages"]).map((part) => ({ part, state: "blank" }));
  return [you, ...rest];
}

// One page for both creating an account and signing in: the form on one side, the sheet it fills in on the other
export function AuthForm({ mode }: { mode: "join" | "login" }) {
  const join = mode === "join";
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const ready = join ? password.length >= 6 : password.length > 0;

  const send = async (address: string, secret: string, create: boolean) => {
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/auth/${create ? "register" : "login"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: address, password: secret }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(PLAIN[data?.error] ?? "Something went wrong. Try again.");
      login(data.token, data.user);
      router.push(create ? "/community/profile" : "/community");
    } catch (error) {
      setErrors({ form: error instanceof TypeError ? "We could not reach CollabMusic. Check your connection and try again." : (error as Error).message });
      setBusy(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!EMAIL.test(email.trim())) found.email = "Enter your email.";
    if (!ready) found.password = join ? "Enter a password of at least 6 characters." : "Enter your password.";
    setErrors(found);
    if (!found.email && !found.password) send(email.trim(), password, join);
  };

  return (
    <main id="content" className="flex-1 grid lg:grid-cols-2">
      <div className="bg-sheet lg:border-r border-rule flex flex-col px-[max(1.25rem,4vw)] lg:px-16 pt-6 pb-16">
        <p className="h-16 flex items-center"><Logo /></p>
        <div className="w-full max-w-[24rem] mx-auto my-auto pt-10">
          <p className="mono text-muted">{join ? "New account · Free" : "Sign in"}</p>
          <h1 className="t-h2 mt-4">{join ? "Start a song" : "Welcome back"}</h1>
          <p className="text-muted mt-3">{join ? "Create a free account. It takes a minute, and no card is asked for." : "Sign in to return to your songs."}</p>
          <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
            {errors.form && <p role="alert" className="border border-record bg-record-soft text-record px-4 py-3">{errors.form}</p>}
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
              {errors.email && <p id="email-error" className="error">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input id="password" name="password" type="password" autoComplete={join ? "new-password" : "current-password"} className="field" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : join ? "password-hint" : undefined} />
              {errors.password ? <p id="password-error" className="error">{errors.password}</p> : join && <p id="password-hint" className="hint">At least 6 characters.</p>}
            </div>
            <button type="submit" className="btn btn-lg w-full" disabled={busy}>{busy ? (join ? "Creating your account…" : "Signing in…") : join ? "Create account" : "Sign in"}</button>
          </form>
          <p className="mt-6 text-muted">{join ? "Already have an account? " : "New here? "}<Link href={join ? "/login" : "/join"} className="link text-ink">{join ? "Sign in" : "Start a song"}</Link></p>

          {DEMO_ON && !join && (
            <section aria-labelledby="demo-title" className="mt-10">
              <h2 id="demo-title" className="mono text-muted pb-3 border-b border-ink font-sans">Demo accounts</h2>
              <ul>
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.email} className="py-3 border-b border-rule flex items-center justify-between gap-4">
                    <p className="min-w-0"><span className="font-medium">{account.name}</span><span className="block t-small text-muted">{account.about}</span></p>
                    <button type="button" className="btn btn-quiet btn-sm shrink-0 max-sm:min-h-11" disabled={busy} aria-label={`Sign in as ${account.name}`} onClick={() => send(account.email, DEMO_PASSWORD, false)}>Sign in</button>
                  </li>
                ))}
              </ul>
              <p className="hint">For checking on this computer only. Password for all three: <span className="num">{DEMO_PASSWORD}</span></p>
            </section>
          )}
        </div>
      </div>

      <aside aria-label={join ? "Your first song" : "Your songs"} className="flex flex-col justify-center px-[max(1.25rem,4vw)] lg:px-16 py-16 max-lg:border-t border-rule">
        <div className="w-full max-w-[32rem] mx-auto">
          <p className="mono text-muted">{join ? "Your first song" : "Where you left off"}</p>
          <p className="serif t-h3 mt-4 max-w-[24rem]">{join ? "The first line on the sheet is open. It is yours." : "Your songs are as you left them."}</p>
          <TrackSheet className="mt-8" title={join ? "Untitled song" : "Your songs"} meta={join ? "Free plan" : "Members only"} lines={sheetLines(join, email, ready)} foot={<p className="mono text-muted">{join ? "Next: your profile, then your first song" : "Only members can open a song"}</p>} />
        </div>
      </aside>
    </main>
  );
}
