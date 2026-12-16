"use client";

import { useEffect, useState } from "react";
import { ScanFace } from "lucide-react";
import { api } from "@/lib/client/api";
import { WaveDivider } from "@/components/ui";
import { TEAM_LINE } from "@/lib/team";

/** Sign-in page, with a one-time "first-time setup" form for the first admin password. */
export default function Login() {
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [setupOn, setSetupOn] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup").then((r) => r.json() as Promise<{ enabled?: boolean }>).then((d) => setSetupOn(!!d?.enabled)).catch(() => {});
  }, []);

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
    <div className="login-stage">
      <div className="login-phone">
        <div className="login-hero">
          <span className="hero-orb hero-orb-a" aria-hidden />
          <span className="hero-orb hero-orb-b" aria-hidden />
          <div className="relative z-10 flex items-center gap-3">
            <span className="brand-mark" aria-hidden><ScanFace className="size-5" /></span>
            <div>
              <p className="text-sm font-semibold">FaceMetrics</p>
            </div>
          </div>
          <WaveDivider />
        </div>
        <div className="space-y-4 px-6 pb-7 pt-2">
          <div>
            <h1 className="text-[1.65rem] font-bold leading-tight tracking-tight text-ink">FaceMetrics Clinical</h1>
            <h2 className="mt-1 text-base font-semibold text-brand-deep">{mode === "login" ? "Sign in" : "First-time setup"}</h2>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div><label className="label" htmlFor="email">{mode === "login" ? "Email or username" : "Email"}</label>
              <input id="email" className="input" type={mode === "login" ? "text" : "email"} autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {mode === "setup" && (
              <div><label className="label" htmlFor="code">Setup code</label>
                <input id="code" className="input" autoComplete="off" required value={code} onChange={(e) => setCode(e.target.value)} /></div>
            )}
            <div><label className="label" htmlFor="pw">{mode === "login" ? "Password" : "New password"}</label>
              <input id="pw" className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            {mode === "setup" && (
              <div><label className="label" htmlFor="pw2">Confirm new password</label>
                <input id="pw2" className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                <p className="mt-1 text-xs text-muted">At least 10 characters, with letters and numbers.</p></div>
            )}
            {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Set password and sign in"}</button>
          </form>
          <p className="text-center text-xs text-muted">
            {mode === "login"
              ? setupOn && <>First time here as administrator? <button className="font-semibold text-brand underline" onClick={() => { setMode("setup"); setErr(""); }}>First-time setup</button></>
              : <button className="font-semibold text-brand underline" onClick={() => { setMode("login"); setErr(""); }}>Back to sign in</button>}
          </p>
          <p className="text-center text-xs text-muted">Forgot your password? Ask your FaceMetrics administrator to reset it.</p>
        </div>
      </div>
      <p className="relative z-10 mt-6 max-w-md text-center text-xs font-semibold text-brand-deep">{TEAM_LINE}</p>
      <p className="relative z-10 mt-1 max-w-md text-center text-xs text-muted">Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images.</p>
    </div>
  );
}
