"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";

interface UserRow { email: string; display_name: string | null; role: string; active: number; has_password: number; locked: number; created_at: string }

export default function ManageUsers() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [err, setErr] = useState("");
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [f, setF] = useState({ email: "", display_name: "", role: "surgeon" });

  const load = useCallback(() => { api<UserRow[]>("/api/admin/users").then(setUsers).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  async function save(body: Record<string, unknown>) {
    setErr(""); setLink(null);
    try {
      const r = await api<{ setup_url: string | null }>("/api/admin/users", { method: "POST", json: body });
      if (r.setup_url) setLink({ email: String(body.email), url: r.setup_url });
      load();
    } catch (e) { setErr((e as Error).message); }
  }

  async function add(ev: React.FormEvent) {
    ev.preventDefault();
    await save({ ...f, setup_link: true });
    setF({ email: "", display_name: "", role: "surgeon" });
  }

  return (
    <div className="space-y-5">
      <h1 className="h1">Manage users</h1>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {link && (
        <section className="card space-y-2 border-teal-300 text-sm">
          <p>Password setup link for <strong>{link.email}</strong>. Send it to them privately. It works once and expires in 48 hours.</p>
          <div className="flex gap-2">
            <input className="input flex-1 font-mono text-xs" readOnly value={link.url} onFocus={(e) => e.target.select()} />
            <button className="btn-secondary" onClick={() => navigator.clipboard.writeText(link.url)}>Copy</button>
          </div>
        </section>
      )}
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-4 sm:items-end">
        <div><label className="label" htmlFor="em">E-mail</label><input id="em" className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="dn">Name</label><input id="dn" className="input" value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></div>
        <div><label className="label" htmlFor="rl">Role</label>
          <select id="rl" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="surgeon">Surgeon</option><option value="staff">Staff</option><option value="admin">Admin</option>
          </select></div>
        <button className="btn-primary">Add user and create link</button>
      </form>
      <section className="card overflow-x-auto">
        {!users ? <p className="text-sm text-slate-500">Loading…</p> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1">E-mail</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.email} className="border-t border-slate-100">
                <td className="py-2">{u.email}</td><td>{u.display_name ?? ""}</td><td>{u.role}</td>
                <td>{!u.active ? "Disabled" : u.locked ? "Locked (wait 15 min)" : u.has_password ? "Active" : "No password yet"}</td>
                <td className="space-x-2 whitespace-nowrap text-right">
                  {!!u.active && <button className="text-teal-800 underline" onClick={() => save({ email: u.email, role: u.role, setup_link: true })}>New setup link</button>}
                  <button className="text-slate-600 underline" onClick={() => save({ email: u.email, role: u.role, active: !u.active })}>{u.active ? "Disable" : "Enable"}</button>
                </td>
              </tr>))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
