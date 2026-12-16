"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";

/** Sign-in page, with a one-time "first-time setup" form for the first admin password. */
export default function Login() {
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (mustChange: boolean) => {
    const next = new URLSearchParams(window.location.search).get("next");
    const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    window.location.href = mustChange ? "/account?first=1" : safe;
  };

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setErr("");
    if (mode === "setup" && password !== confirm) { setErr("Passwords do not match"); return; }
    setBusy(true);
    try {
      if (mode === "login") {
        const r = await api<{ mustChangePassword: boolean }>("/api/auth/login", { method: "POST", json: { email, password } });
        go(r.mustChangePassword);
      } else {
        await api("/api/auth/setup", { method: "POST", json: { email, code, password } });
        go(false);
      }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-sm space-y-4 pt-6">
      <h1 className="h1">{mode === "login" ? "Sign in" : "First-time setup"}</h1>
      <form onSubmit={submit} className="card space-y-3">
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {mode === "setup" && (
          <div><label className="label" htmlFor="code">Setup code</label>
            <input id="code" className="input" autoComplete="off" required value={code} onChange={(e) => setCode(e.target.value)} /></div>
        )}
        <div><label className="label" htmlFor="pw">{mode === "login" ? "Password" : "New password"}</label>
          <input id="pw" className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {mode === "setup" && (
          <div><label className="label" htmlFor="pw2">Confirm new password</label>
            <input id="pw2" className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">At least 10 characters, with letters and numbers.</p></div>
        )}
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Set password and sign in"}</button>
      </form>
      <p className="text-center text-xs text-slate-500">
        {mode === "login"
          ? <>First time here as administrator? <button className="underline" onClick={() => { setMode("setup"); setErr(""); }}>First-time setup</button></>
          : <button className="underline" onClick={() => { setMode("login"); setErr(""); }}>Back to sign in</button>}
      </p>
      <p className="text-center text-xs text-slate-500">Forgot your password? Ask your FaceMetrics administrator to reset it.</p>
    </div>
  );
}
