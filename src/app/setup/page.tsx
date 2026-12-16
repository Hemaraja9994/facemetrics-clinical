"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";

export default function SetupPassword() {
  const token = useRef("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The token travels in the URL fragment so it never reaches server logs; remove it from the address bar.
    if (window.location.hash) token.current = window.location.hash.slice(1);
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  }, []);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setErr("");
    if (password !== confirm) { setErr("The two passwords do not match"); return; }
    setBusy(true);
    try {
      await api("/api/auth/setup", { method: "POST", json: { token: token.current, password } });
      window.location.assign("/");
    } catch (e) {
      setErr((e as Error).message); setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4">
      <h1 className="h1">Set your password</h1>
      <section className="card space-y-4">
        <div><label className="label" htmlFor="pw">New password (at least 10 characters)</label>
          <input id="pw" className="input" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div><label className="label" htmlFor="pw2">Repeat password</label>
          <input id="pw2" className="input" type="password" autoComplete="new-password" minLength={10} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : "Save and sign in"}</button>
      </section>
      <p className="text-xs text-slate-500">The link works once and expires after 48 hours.</p>
    </form>
  );
}
