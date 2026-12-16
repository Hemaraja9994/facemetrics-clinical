"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";

interface Row { email: string; display_name: string | null; role: string; active: number; must_change_password: number; has_password: number; created_at: string }

/** Admin: manage the clinical team's accounts. */
export default function Users() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ email: "", display_name: "", role: "staff", temp_password: "" });

  const load = useCallback(() => api<Row[]>("/api/users").then(setRows).catch((e) => setErr(e.message)), []);
  useEffect(() => { let alive = true; api<Row[]>("/api/users").then((r) => { if (alive) setRows(r); }).catch((e) => { if (alive) setErr(e.message); }); return () => { alive = false; }; }, []);

  async function add(ev: React.FormEvent) {
    ev.preventDefault(); setErr(""); setMsg("");
    try {
      await api("/api/users", { method: "POST", json: form });
      setMsg(`Account created for ${form.email}. Give them the temporary password in person; they must change it at first sign-in.`);
      setForm({ email: "", display_name: "", role: "staff", temp_password: "" });
      load();
    } catch (e) { setErr((e as Error).message); }
  }

  async function patch(email: string, body: Record<string, unknown>, done: string) {
    setErr(""); setMsg("");
    try { await api(`/api/users/${encodeURIComponent(email)}`, { method: "PATCH", json: body }); setMsg(done); load(); }
    catch (e) { setErr((e as Error).message); }
  }

  function reset(email: string) {
    const pw = window.prompt(`New temporary password for ${email} (at least 10 characters, letters and numbers):`);
    if (pw) patch(email, { temp_password: pw }, `Password reset for ${email}. They must change it at next sign-in.`);
  }

  return (
    <div className="space-y-5">
      <h1 className="h1">Team accounts</h1>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {msg && <p className="text-sm text-teal-800">{msg}</p>}
      <section className="card overflow-x-auto">
        {!rows ? <p className="text-sm text-slate-500">Loading…</p> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1">Email</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.email} className="border-t border-slate-100">
                <td className="py-2">{r.email}</td>
                <td>{r.display_name ?? "—"}</td>
                <td>
                  <select className="input w-auto" value={r.role} onChange={(e) => patch(r.email, { role: e.target.value }, `Role updated for ${r.email}.`)}>
                    <option value="admin">admin</option><option value="surgeon">surgeon</option><option value="staff">staff</option>
                  </select>
                </td>
                <td>{!r.active ? "Deactivated" : !r.has_password ? "No password yet" : r.must_change_password ? "Temporary password" : "Active"}</td>
                <td className="space-x-2 whitespace-nowrap text-right">
                  <button className="btn-secondary" onClick={() => reset(r.email)}>Reset password</button>
                  <button className="btn-secondary" onClick={() => patch(r.email, { active: !r.active }, `${r.email} ${r.active ? "deactivated" : "reactivated"}.`)}>{r.active ? "Deactivate" : "Reactivate"}</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-2">
        <h2 className="h2 sm:col-span-2">Add team member</h2>
        <div><label className="label" htmlFor="ue">Email</label><input id="ue" className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="un">Name (optional)</label><input id="un" className="input" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></div>
        <div><label className="label" htmlFor="ur">Role</label>
          <select id="ur" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="staff">staff</option><option value="surgeon">surgeon</option><option value="admin">admin</option>
          </select></div>
        <div><label className="label" htmlFor="up">Temporary password</label><input id="up" className="input" required value={form.temp_password} onChange={(e) => setForm({ ...form, temp_password: e.target.value })} />
          <p className="mt-1 text-xs text-slate-500">At least 10 characters, letters and numbers. They change it at first sign-in.</p></div>
        <div className="sm:col-span-2"><button className="btn-primary">Add account</button></div>
      </form>
    </div>
  );
}
