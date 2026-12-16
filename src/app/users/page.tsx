"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { api } from "@/lib/client/api";
import { IconTile, PageHero, initials } from "@/components/ui";

interface Row { email: string; username: string | null; display_name: string | null; role: string; active: number; must_change_password: number; has_password: number; created_at: string }
interface Issued { username: string; password: string; display_name: string }

/** Admin: manage the clinical team's accounts. */
export default function Users() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [issued, setIssued] = useState<Issued | null>(null);
  const [copied, setCopied] = useState("");
  const [form, setForm] = useState({ email: "", display_name: "", role: "staff" });

  const load = useCallback(() => api<Row[]>("/api/users").then(setRows).catch((e) => setErr(e.message)), []);
  useEffect(() => { let alive = true; api<Row[]>("/api/users").then((r) => { if (alive) setRows(r); }).catch((e) => { if (alive) setErr(e.message); }); return () => { alive = false; }; }, []);

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch { setCopied(""); setErr("Could not copy. Select the text instead."); }
  }

  async function add(ev: React.FormEvent) {
    ev.preventDefault(); setErr(""); setMsg("");
    try {
      const r = await api<Issued & { email: string | null; role: string }>("/api/users", { method: "POST", json: { display_name: form.display_name, email: form.email, role: form.role } });
      setIssued({ username: r.username, password: r.password, display_name: r.display_name });
      setCopied("");
      setForm({ email: "", display_name: "", role: "staff" });
      load();
    } catch (e) { setErr((e as Error).message); }
  }

  async function patch(email: string, body: Record<string, unknown>, done: string) {
    setErr(""); setMsg("");
    try { await api(`/api/users/${encodeURIComponent(email)}`, { method: "PATCH", json: body }); setMsg(done); load(); }
    catch (e) { setErr((e as Error).message); }
  }

  async function reset(row: Row) {
    setErr(""); setMsg("");
    try {
      const r = await api<{ username: string; password: string }>(`/api/users/${encodeURIComponent(row.username || row.email)}`, { method: "PATCH", json: { generate_password: true } });
      setIssued({ username: r.username, password: r.password, display_name: row.display_name || r.username });
      setCopied("");
      load();
    } catch (e) { setErr((e as Error).message); }
  }

  function status(r: Row) {
    if (!r.active) return "Deactivated";
    if (!r.has_password) return "No password yet";
    if (r.must_change_password) return "Temporary password";
    return "Active";
  }

  const signInId = (r: Row) => r.username || r.email;
  const realEmail = (r: Row) => r.email.includes("@") ? r.email : null;

  return (
    <div className="space-y-5">
      <PageHero title="Team accounts" subtitle="Add user creates a username and a password. They are shown once so you can share them." />
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      {msg && <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{msg}</p>}
      {issued && (
        <section className="card space-y-3" aria-live="polite">
          <h2 className="h2">Sign-in details for {issued.display_name}</h2>
          <p className="text-sm text-muted">Shown once. Copy them now and share them with this person.</p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f6f3fc] px-3 py-2">
            <div><span className="label">Username</span><span className="font-mono text-base font-semibold">{issued.username}</span></div>
            <button type="button" className="btn-secondary" onClick={() => copy("username", issued.username)}><Copy className="size-4" aria-hidden /> {copied === "username" ? "Copied" : "Copy"}</button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f6f3fc] px-3 py-2">
            <div><span className="label">Password</span><span className="font-mono text-base font-semibold">{issued.password}</span></div>
            <button type="button" className="btn-secondary" onClick={() => copy("password", issued.password)}><Copy className="size-4" aria-hidden /> {copied === "password" ? "Copied" : "Copy"}</button>
          </div>
          <button type="button" className="btn-primary" onClick={() => copy("both", `Username: ${issued.username}\nPassword: ${issued.password}`)}>{copied === "both" ? "Copied" : "Copy username and password"}</button>
        </section>
      )}
      <section className="card">
        {!rows ? <p className="text-sm text-muted">Loading…</p> : rows.map((r) => (
          <article key={r.email} className="list-row items-start">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand text-xs font-bold text-white" aria-hidden>{initials(r.display_name || signInId(r))}</span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink">{r.display_name ?? "—"}</div>
              <div className="break-all text-sm text-muted">{signInId(r)}{realEmail(r) && realEmail(r) !== signInId(r) ? ` · ${realEmail(r)}` : ""}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="value-pill">{status(r)}</span>
                <select className="input w-auto" aria-label={`Role for ${signInId(r)}`} value={r.role} onChange={(e) => patch(r.email, { role: e.target.value }, `Role updated for ${signInId(r)}.`)}>
                  <option value="admin">admin</option><option value="surgeon">surgeon</option><option value="staff">staff</option>
                </select>
                <button type="button" className="btn-secondary" onClick={() => reset(r)}>Reset password</button>
                <button type="button" className="btn-secondary" onClick={() => patch(r.email, { active: !r.active }, `${signInId(r)} ${r.active ? "deactivated" : "reactivated"}.`)}>{r.active ? "Deactivate" : "Reactivate"}</button>
              </div>
            </div>
          </article>
        ))}
      </section>
      <form onSubmit={add} className="card grid gap-3 sm:grid-cols-2">
        <h2 className="h2 flex items-center gap-2 sm:col-span-2"><IconTile icon={UserPlus} tone="violet" /> Add user</h2>
        <div className="sm:col-span-2"><label className="label" htmlFor="un">Name</label><input id="un" className="input" required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></div>
        <div><label className="label" htmlFor="ue">Email (optional)</label><input id="ue" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="ur">Role</label>
          <select id="ur" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="staff">staff</option><option value="surgeon">surgeon</option><option value="admin">admin</option>
          </select></div>
        <div className="sm:col-span-2"><button className="btn-primary">Add user</button></div>
      </form>
    </div>
  );
}
