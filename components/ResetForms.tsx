"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import type { Line } from "@/components/TrackSheet";
import { API_URL } from "@/lib/api";

const REST: Line[] = ["Your songs", "Requests", "Messages"].map((part) => ({ part, state: "blank" }));
const post = async (path: string, body: unknown) => {
  const response = await fetch(`${API_URL}/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!response) throw new Error("We could not reach CollabMusic. Check your connection and try again.");
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ? `${data.error}.`.replace("..", ".") : "Something went wrong. Try again.");
};

// Step one: ask for a link by email
export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter your email.");
    setError("");
    setBusy(true);
    try {
      await post("forgot", { email: email.trim() });
      setSent(true);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell label="Your account" saying="Your songs stay where they are while you set a new password." sheet={{ title: "Your songs", meta: "Members only", lines: [{ part: "You", state: sent ? "recording" : "open", note: sent ? "Link sent" : "Locked out" }, ...REST], foot: "Nothing is deleted" }}>
      <p className="mono text-muted">Password</p>
      {sent ? (
        <div role="status">
          <h1 className="t-h2 mt-4">Check your email</h1>
          <p className="text-muted mt-3">If <span className="text-ink break-all">{email.trim()}</span> has an account, a link to set a new password is on its way. It works once, for one hour.</p>
          <p className="text-muted mt-3">Nothing after a few minutes? Look in your spam folder, or <button type="button" className="link text-ink" onClick={() => setSent(false)}>try another email</button>.</p>
          <p className="mt-8"><Link href="/login" className="btn btn-quiet w-full">Back to sign in</Link></p>
        </div>
      ) : (
        <>
          <h1 className="t-h2 mt-4">Forgot your password?</h1>
          <p className="text-muted mt-3">Enter the email of your account. We will send a link to set a new password.</p>
          <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "email-error" : undefined} />
              {error && <p id="email-error" role="alert" className="error">{error}</p>}
            </div>
            <button type="submit" className="btn btn-lg w-full" disabled={busy}>{busy ? "Sending…" : "Send the link"}</button>
          </form>
          <p className="mt-6 text-muted">Remembered it? <Link href="/login" className="link text-ink">Sign in</Link></p>
        </>
      )}
    </AuthShell>
  );
}

// Step two: the link from the email opens this, to choose the new password
export function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const ready = password.length >= 6;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return setError("Enter a password of at least 6 characters.");
    setError("");
    setBusy(true);
    try {
      await post("reset", { token, password });
      setDone(true);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const you: Line = done ? { part: "You", state: "recorded", note: "Back in", fresh: true } : ready ? { part: "You", state: "recording" } : { part: "You", state: "open", note: "New password" };
  return (
    <AuthShell label="Your account" saying="One new password, and you are back with your songs." sheet={{ title: "Your songs", meta: "Members only", lines: [you, ...REST], foot: "Other devices are signed out" }}>
      <p className="mono text-muted">Password</p>
      {done ? (
        <div role="status">
          <h1 className="t-h2 mt-4">Password changed</h1>
          <p className="text-muted mt-3">Sign in with your new password. Any other device that was signed in has been signed out.</p>
          <p className="mt-8"><Link href="/login" className="btn btn-lg w-full">Sign in</Link></p>
        </div>
      ) : !token ? (
        <>
          <h1 className="t-h2 mt-4">This link is not complete</h1>
          <p className="text-muted mt-3">Open the link from the email again, or ask for a new one.</p>
          <p className="mt-8"><Link href="/forgot" className="btn btn-lg w-full">Ask for a new link</Link></p>
        </>
      ) : (
        <>
          <h1 className="t-h2 mt-4">Choose a new password</h1>
          <p className="text-muted mt-3">It replaces the old one straight away.</p>
          <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
            <div>
              <label htmlFor="password" className="label">New password</label>
              <input id="password" name="password" type="password" autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "password-error" : "password-hint"} />
              {error
                ? <p id="password-error" role="alert" className="error">{error}{error.includes("run out") && <> <Link href="/forgot" className="link">Ask for a new link</Link></>}</p>
                : <p id="password-hint" className="hint">At least 6 characters.</p>}
            </div>
            <button type="submit" className="btn btn-lg w-full" disabled={busy}>{busy ? "Saving…" : "Save the new password"}</button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
