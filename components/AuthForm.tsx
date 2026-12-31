"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/context/AuthContext";

// The server's own messages, said plainly
const PLAIN: Record<string, string> = {
  "User already exists": "That email already has an account. Sign in instead.",
  "Invalid credentials": "That email and password do not match.",
};

// One form for both creating an account and signing in
export function AuthForm({ mode }: { mode: "join" | "login" }) {
  const join = mode === "join";
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter your email.";
    if (join ? password.length < 6 : !password) found.password = join ? "Enter a password of at least 6 characters." : "Enter your password.";
    setErrors(found);
    if (found.email || found.password) return;
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/auth/${join ? "register" : "login"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(PLAIN[data?.error] ?? "Something went wrong. Try again.");
      login(data.token, data.user);
      router.push(join ? "/community/profile" : "/community");
    } catch (error) {
      setErrors({ form: error instanceof TypeError ? "We could not reach CollabMusic. Check your connection and try again." : (error as Error).message });
      setBusy(false);
    }
  };

  return (
    <main id="content" className="flex-1 page grid12 content-start gap-y-10 pt-6 pb-20">
      <p className="col-span-4 md:col-span-12 h-16 flex items-center"><Logo /></p>
      <div className="col-span-4 md:col-span-6 md:col-start-4 lg:col-span-4 lg:col-start-5 md:mt-10">
        <h1 className="t-h2">{join ? "Start a song" : "Welcome back"}</h1>
        <p className="text-muted mt-3">{join ? "Create a free account. It takes a minute." : "Sign in to return to your songs."}</p>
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
      </div>
    </main>
  );
}
