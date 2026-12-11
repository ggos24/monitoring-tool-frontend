"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const search = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        setError(res.status === 401 ? "Wrong password." : `Sign-in failed (${res.status}).`);
        setBusy(false);
        return;
      }
      // Full page load so every request after this carries the cookie.
      window.location.assign(safeNext(search.get("next")));
    } catch {
      setError("Sign-in failed. Check your connection.");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <div className="size-2 bg-success" aria-hidden />
          <span className="font-mono text-sm text-foreground">U24-monitoring</span>
        </div>
        <label htmlFor="site-password" className="mt-6 block font-mono text-[11px] uppercase tracking-[0.1em] text-text-tertiary">
          Password
        </label>
        <input
          id="site-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 h-9 w-full border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-strong"
        />
        {error && <p className="mt-2 font-mono text-xs text-destructive">{error}</p>}
        <button
          type="submit"
          disabled={busy || password.length === 0}
          className="mt-4 inline-flex h-9 w-full items-center justify-center border border-strong bg-foreground font-mono text-xs text-primary-foreground hover:bg-text-secondary disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  return raw;
}
