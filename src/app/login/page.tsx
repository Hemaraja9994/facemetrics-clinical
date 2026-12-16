"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";

function safeNext(): string {
  const n = new URLSearchParams(window.location.search).get("next") ?? "/";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setErr(""); setBusy(true);
    try {
      await api("/api/auth/login", { method: "POST", json: { email, password } });
      window.location.assign(safeNext());
    } catch (e) {
      setErr((e as Error).message); setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4">
      <h1 className="h1">Sign in</h1>
      <section className="card space-y-4">
        <div><label className="label" htmlFor="email">E-mail</label>
          <input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </section>
      <p className="text-xs text-slate-500">No password yet, or forgotten it? Ask an admin for a password setup link.</p>
    </form>
  );
}
