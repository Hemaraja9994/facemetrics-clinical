"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProgressRing from "@/components/progress/ProgressRing";
import { summariseSession, type SessionProgressRow } from "@/lib/progress/journey";
import { IdCard, Search, UserPlus } from "lucide-react";
import { api } from "@/lib/client/api";
import { ActionLink, IconTile, PageHero } from "@/components/ui";
import { dayKey, formatDate } from "@/lib/dates";
import { MODULES } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";

interface Row { id: string; age_years: number | null; sex: string; ancestry_region: string | null; consent_research: number; session_count: number; last_session: string | null; retention_until: string | null; created_at?: string; modules?: string | null }

export default function Subjects() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [moduleId, setModuleId] = useState<ModuleId | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api<Row[]>("/api/subjects").then(setRows).catch((e) => setErr(e.message)); }, []);
  // Latest session's completion per subject, for the rings.
  const [ring, setRing] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    api<{ sessions: SessionProgressRow[] }>("/api/progress").then((d) => {
      const m = new Map<string, number>();
      for (const s of d.sessions) if (!m.has(s.subject_id)) m.set(s.subject_id, summariseSession(s).completion); // newest first
      setRing(m);
    }).catch(() => {});
  }, []);
  const filtered = (rows ?? []).filter((r) => {
    if (q && !r.id.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (moduleId && !(r.modules ?? "").split(",").includes(moduleId)) return false;
    if (from || to) {
      const day = dayKey(r.last_session ?? r.created_at);
      if (!day || (from && day < from) || (to && day > to)) return false;
    }
    return true;
  });
  const filtering = !!(q || moduleId || from || to);
  return (
    <div className="space-y-4">
      <PageHero title="Subjects" subtitle="Pseudonymous IDs only. Keep the link to hospital records outside this system." />
      <ActionLink href="/subjects/new" title="Register subject" tone="indigo" icon={UserPlus} />
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto_auto] lg:items-end" role="search">
        <label className="block sm:col-span-2 lg:col-span-1">
          <span className="label">Pseudonym</span>
          <span className="search-shell"><Search className="size-4 shrink-0 text-brand" aria-hidden /><input placeholder="FM-…" value={q} onChange={(e) => setQ(e.target.value)} /></span>
        </label>
        <label className="block">
          <span className="label">Module</span>
          <select className="input" value={moduleId} onChange={(e) => setModuleId(e.target.value as ModuleId | "")}>
            <option value="">All modules</option>
            {MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Last session from</span><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="block"><span className="label">to</span><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {filtering ? <button type="button" className="btn-secondary h-[42px]" onClick={() => { setQ(""); setModuleId(""); setFrom(""); setTo(""); }}>Clear</button> : <span className="hidden lg:block" />}
      </div>
      {rows && <p className="text-xs text-muted" aria-live="polite">{filtered.length} of {rows.length} {rows.length === 1 ? "subject" : "subjects"}</p>}
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="card md:hidden">
        {!rows ? <p className="text-sm text-muted">Loading…</p> : filtered.length === 0 ? <p className="text-sm text-muted">No subjects.</p> : filtered.map((r) => (
          <div key={r.id} className="list-row">
            {ring.has(r.id) ? <ProgressRing value={ring.get(r.id)!} size={44} label={`Latest session ${Math.round(ring.get(r.id)! * 100)}% complete`} /> : <IconTile icon={IdCard} tone="violet" />}
            <div className="min-w-0 flex-1">
              <Link href={`/subjects/${r.id}`} className="link font-mono">{r.id}</Link>
              <p className="text-xs text-muted">{r.age_years ?? "—"} y · {r.sex} · {r.ancestry_region ?? "—"}</p>
              {r.modules && <p className="text-xs text-muted">{r.modules.split(",").map((m) => MODULES.find((x) => x.id === m)?.name ?? m).join(", ")}</p>}
              <p className="text-xs text-muted">Research consent {r.consent_research ? "Yes" : "No"} · {r.session_count} sessions · last {formatDate(r.last_session)}</p>
            </div>
            <span className="value-pill max-w-[7.5rem] shrink-0 truncate" title="Retain until">{formatDate(r.retention_until)}</span>
          </div>
        ))}
      </div>
      <div className="card hidden overflow-x-auto p-0 md:block">
        <table className="data-table">
          <thead><tr><th><span className="sr-only">Latest session progress</span></th><th>ID</th><th>Age</th><th>Sex</th><th>Background</th><th>Research consent</th><th>Sessions</th><th>Last session</th><th>Retain until</th></tr></thead>
          <tbody>{filtered.map((r) => (
            <tr key={r.id}>
              <td className="w-12">{ring.has(r.id) ? <ProgressRing value={ring.get(r.id)!} size={34} stroke={4} label={`Latest session ${Math.round(ring.get(r.id)! * 100)}% complete`} /> : null}</td>
              <td><Link href={`/subjects/${r.id}`} className="link font-mono">{r.id}</Link></td>
              <td>{r.age_years ?? "—"}</td><td>{r.sex}</td><td>{r.ancestry_region ?? "—"}</td><td>{r.consent_research ? "Yes" : "No"}</td>
              <td><span className="value-pill">{r.session_count}</span></td><td>{formatDate(r.last_session)}</td><td>{formatDate(r.retention_until)}</td>
            </tr>))}
          </tbody>
        </table>
        {rows && !filtered.length && <p className="p-3 text-sm text-muted">No subjects.</p>}
        {!rows && !err && <p className="p-3 text-sm text-muted">Loading…</p>}
      </div>
    </div>
  );
}
