"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";

export default function Account() {
  const [me, setMe] = useState<{ email: string; displayName: string | null; role: string } | null>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { api<{ email: string; displayName: string | null; role: string }>("/api/me").then(setMe).catch(() => {}); }, []);

  async function change(ev: React.FormEvent) {
    ev.preventDefault();
    setErr(""); setMsg("");
    if (password !== confirm) { setErr("The two new passwords do not match"); return; }
    try {
      await api("/api/auth/password", { method: "POST", json: { current, password } });
      setCurrent(""); setPassword(""); setConfirm("");
      setMsg("Password changed. Other devices have been signed out.");
    } catch (e) { setErr((e as Error).message); }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.assign("/login");
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="h1">My account</h1>
      <section className="card space-y-2 text-sm">
        <p>{me ? <>Signed in as <strong>{me.email}</strong> ({me.role})</> : "…"}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={logout}>Sign out</button>
          {me?.role === "admin" && <Link href="/admin/users" className="btn-secondary">Manage users</Link>}
        </div>
      </section>
      <form onSubmit={change} className="card space-y-4">
        <h2 className="h2">Change password</h2>
        <div><label className="label" htmlFor="cur">Current password</label>
          <input id="cur" className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div><label className="label" htmlFor="new">New password (at least 10 characters)</label>
          <input id="new" className="input" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div><label className="label" htmlFor="new2">Repeat new password</label>
          <input id="new2" className="input" type="password" autoComplete="new-password" minLength={10} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        {msg && <p className="text-sm text-teal-800">{msg}</p>}
        <button className="btn-primary">Change password</button>
      </form>
    </div>
  );
}
