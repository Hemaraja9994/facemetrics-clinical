"use client";

import { useEffect, useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { api } from "@/lib/client/api";
import { IconTile, PageHero } from "@/components/ui";
import ProfileCard from "@/components/account/ProfileCard";
import SettingsCard from "@/components/account/SettingsCard";

interface Me { email: string; displayName: string | null; role: string; mustChangePassword?: boolean }

export default function Account() {
  const [me, setMe] = useState<Me | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { let alive = true; api<Me>("/api/me").then((m) => { if (alive) setMe(m); }).catch(() => {}); return () => { alive = false; }; }, []);

  async function change(ev: React.FormEvent) {
    ev.preventDefault();
    setErr(""); setMsg("");
    if (next !== confirm) { setErr("New passwords do not match"); return; }
    try {
      await api("/api/auth/password", { method: "POST", json: { current, next } });
      setCurrent(""); setNext(""); setConfirm("");
      if (me?.mustChangePassword) { window.location.href = "/"; return; }
      setMsg("Password changed. Other devices have been signed out.");
    } catch (e) { setErr((e as Error).message); }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHero
        title="Account"
        subtitle={me ? <>Hello, {me.displayName || me.email}<span className="mt-1 block">Signed in as <b>{me.email}</b> ({me.role})</span></> : "…"}
      />
      {me?.mustChangePassword && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">You are using a temporary password. Please choose your own password to continue.</p>}
      {me && !me.mustChangePassword && (me.role === "admin" || me.role === "surgeon") && <ProfileCard />}
      {me && !me.mustChangePassword && me.role === "admin" && <SettingsCard />}
      <form onSubmit={change} className="card space-y-3">
        <h2 className="h2 flex items-center gap-2"><IconTile icon={KeyRound} tone="violet" /> Change password</h2>
        <div><label className="label" htmlFor="cur">Current password</label>
          <input id="cur" className="input" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div><label className="label" htmlFor="new">New password</label>
          <input id="new" className="input" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
          <p className="mt-1 text-xs text-muted">At least 10 characters, with letters and numbers.</p></div>
        <div><label className="label" htmlFor="new2">Confirm new password</label>
          <input id="new2" className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        {msg && <p className="text-sm font-medium text-emerald-800">{msg}</p>}
        <button className="btn-primary w-full">Change password</button>
      </form>
      <button className="btn-secondary" onClick={logout}><LogOut className="size-4" aria-hidden /> Sign out</button>
    </div>
  );
}
