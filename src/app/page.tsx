"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";

interface SessionRow { id: string; subject_id: string; module: ModuleId; timepoint: string; created_at: string; image_count: number }

export default function Dashboard() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [me, setMe] = useState<{ email: string; role: string } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api<{ email: string; role: string }>("/api/me").then(setMe).catch((e) => setErr(e.message));
    api<SessionRow[]>("/api/sessions").then(setSessions).catch(() => setSessions([]));
  }, []);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Dashboard</h1>
          <p className="text-sm text-slate-600">{me ? `Signed in as ${me.email} (${me.role})` : err || "…"}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/subjects/new" className="btn-primary">Register subject</Link>
          <Link href="/subjects" className="btn-secondary">All subjects</Link>
        </div>
      </div>
      <section className="card">
        <h2 className="h2 mb-3">Recent sessions</h2>
        {!sessions ? <p className="text-sm text-slate-500">Loading…</p> : sessions.length === 0 ? <p className="text-sm text-slate-500">No sessions yet.</p> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1">Session</th><th>Subject</th><th>Module</th><th>Timepoint</th><th>Photos</th><th>Date</th></tr></thead>
            <tbody>{sessions.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="py-2"><Link className="text-teal-800 underline" href={`/sessions/${s.id}`}>{s.id}</Link></td>
                <td><Link className="underline" href={`/subjects/${s.subject_id}`}>{s.subject_id}</Link></td>
                <td>{MODULE_BY_ID[s.module]?.name ?? s.module}</td><td>{s.timepoint}</td><td>{s.image_count}</td><td>{s.created_at.slice(0, 10)}</td>
              </tr>))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
