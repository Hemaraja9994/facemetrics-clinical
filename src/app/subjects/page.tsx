"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IdCard, Search, UserPlus } from "lucide-react";
import { api } from "@/lib/client/api";
import { ActionLink, IconTile, PageHero } from "@/components/ui";

interface Row { id: string; age_years: number | null; sex: string; ancestry_region: string | null; consent_research: number; session_count: number; last_session: string | null; retention_until: string | null }

export default function Subjects() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api<Row[]>("/api/subjects").then(setRows).catch((e) => setErr(e.message)); }, []);
  const filtered = (rows ?? []).filter((r) => r.id.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <PageHero title="Subjects" subtitle="Pseudonymous IDs only. Keep the link to hospital records outside this system." />
      <ActionLink href="/subjects/new" title="Register subject" tone="indigo" icon={UserPlus} />
      <div className="search-shell max-w-xl">
        <Search className="size-4 shrink-0 text-brand" aria-hidden />
        <input placeholder="Search pseudonym (FM-…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search pseudonym (FM-…)" />
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="card md:hidden">
        {!rows ? <p className="text-sm text-muted">Loading…</p> : filtered.length === 0 ? <p className="text-sm text-muted">No subjects.</p> : filtered.map((r) => (
          <div key={r.id} className="list-row">
            <IconTile icon={IdCard} tone="violet" />
            <div className="min-w-0 flex-1">
              <Link href={`/subjects/${r.id}`} className="link font-mono">{r.id}</Link>
              <p className="text-xs text-muted">{r.age_years ?? "—"} y · {r.sex} · {r.ancestry_region ?? "—"}</p>
              <p className="text-xs text-muted">Research consent {r.consent_research ? "Yes" : "No"} · {r.session_count} sessions · last {r.last_session?.slice(0, 10) ?? "—"}</p>
            </div>
            <span className="value-pill">{r.retention_until ?? "—"}</span>
          </div>
        ))}
      </div>
      <div className="card hidden overflow-x-auto p-0 md:block">
        <table className="data-table">
          <thead><tr><th>ID</th><th>Age</th><th>Sex</th><th>Background</th><th>Research consent</th><th>Sessions</th><th>Last session</th><th>Retain until</th></tr></thead>
          <tbody>{filtered.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/subjects/${r.id}`} className="link font-mono">{r.id}</Link></td>
              <td>{r.age_years ?? "—"}</td><td>{r.sex}</td><td>{r.ancestry_region ?? "—"}</td><td>{r.consent_research ? "Yes" : "No"}</td>
              <td><span className="value-pill">{r.session_count}</span></td><td>{r.last_session?.slice(0, 10) ?? "—"}</td><td>{r.retention_until ?? "—"}</td>
            </tr>))}
          </tbody>
        </table>
        {rows && !filtered.length && <p className="p-3 text-sm text-muted">No subjects.</p>}
        {!rows && !err && <p className="p-3 text-sm text-muted">Loading…</p>}
      </div>
    </div>
  );
}
