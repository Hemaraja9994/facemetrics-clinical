"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";

interface Row { id: string; age_years: number | null; sex: string; ancestry_region: string | null; consent_research: number; session_count: number; last_session: string | null; retention_until: string | null }

export default function Subjects() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api<Row[]>("/api/subjects").then(setRows).catch((e) => setErr(e.message)); }, []);
  const filtered = (rows ?? []).filter((r) => r.id.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="h1">Subjects</h1><p className="text-sm text-slate-600">Pseudonymous IDs only. Keep the link to hospital records outside this system.</p></div>
        <Link href="/subjects/new" className="btn-primary">Register subject</Link>
      </div>
      <input className="input max-w-xs" placeholder="Search pseudonym (FM-…)" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600"><tr><th className="px-3 py-2">ID</th><th>Age</th><th>Sex</th><th>Background</th><th>Research consent</th><th>Sessions</th><th>Last session</th><th>Retain until</th></tr></thead>
          <tbody>{filtered.map((r) => (
            <tr key={r.id} className="border-t border-slate-100">
              <td className="px-3 py-2"><Link href={`/subjects/${r.id}`} className="font-mono text-teal-800 underline">{r.id}</Link></td>
              <td>{r.age_years ?? "—"}</td><td>{r.sex}</td><td>{r.ancestry_region ?? "—"}</td><td>{r.consent_research ? "Yes" : "No"}</td>
              <td>{r.session_count}</td><td>{r.last_session?.slice(0, 10) ?? "—"}</td><td>{r.retention_until ?? "—"}</td>
            </tr>))}
          </tbody>
        </table>
        {rows && !filtered.length && <p className="p-3 text-sm text-slate-500">No subjects.</p>}
      </div>
    </div>
  );
}
