"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { api } from "@/lib/client/api";
import { IconTile, PageHero, initials } from "@/components/ui";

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

  function status(r: Row) {
    if (!r.active) return "Deactivated";
    if (!r.has_password) return "No password yet";
    if (r.must_change_password) return "Temporary password";
    return "Active";
  }

  return (
    <div className="space-y-5">
      <PageHero title="Team accounts" />
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {msg && <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{msg}</p>}
      <section className="card">
        {!rows ? <p className="text-sm text-muted">Loading…</p> : rows.map((r) => (
          <article key={r.email} className="list-row items-start">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand text-xs font-bold text-white" aria-hidden>{initials(r.display_name || r.email)}</span>
            <div className="min-w-0 flex-1">
              <div className="break-all font-semibold text-ink">{r.email}</div>
              <div className="text-sm text-muted">{r.display_name ?? "—"}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="value-pill">{status(r)}</span>
                <select className="input w-auto" aria-label={`Role for ${r.email}`} value={r.role} onChange={(e) => patch(r.email, { role: e.target.value }, `Role updated for ${r.email}.`)}>
                  <option value="admin">admin</option><option value="surgeon">surgeon</option><option value="staff">staff</option>
                </select>
                <button className="btn-secondary" onClick={() => reset(r.email)}>Reset password</button>
                <button className="btn-secondary" onClick={() => patch(r.email, { active: !r.active }, `${r.email} ${r.active ? "deactivated" : "reactivated"}.`)}>{r.active ? "Deactivate" : "Reactivate"}</button>
              </div>
            </div>
          </article>
        ))}
      </section>
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-2">
        <h2 className="h2 flex items-center gap-2 sm:col-span-2"><IconTile icon={UserPlus} tone="violet" /> Add team member</h2>
        <div><label className="label" htmlFor="ue">Email</label><input id="ue" className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="un">Name (optional)</label><input id="un" className="input" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></div>
        <div><label className="label" htmlFor="ur">Role</label>
          <select id="ur" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="staff">staff</option><option value="surgeon">surgeon</option><option value="admin">admin</option>
          </select></div>
        <div><label className="label" htmlFor="up">Temporary password</label><input id="up" className="input" required value={form.temp_password} onChange={(e) => setForm({ ...form, temp_password: e.target.value })} />
          <p className="mt-1 text-xs text-muted">At least 10 characters, letters and numbers. They change it at first sign-in.</p></div>
        <div className="sm:col-span-2"><button className="btn-primary">Add account</button></div>
      </form>
    </div>
  );
}
