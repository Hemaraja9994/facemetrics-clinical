"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { PageHero } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { useMe } from "@/lib/client/me";

interface Row { id: string; retention_until: string; created_at: string; consent_research: number; session_count: number }

export default function CompliancePage() {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [reason, setReason] = useState("Retention period ended");
  const load = () => api<{ subjects: Row[] }>("/api/compliance").then((d) => setRows(d.subjects)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function purge(id: string) {
    if (!confirm(`Permanently erase ${id} and all related files?`)) return;
    try { await api("/api/compliance", { method: "POST", json: { id, reason } }); load(); } catch (e) { setErr((e as Error).message); }
  }

  if (me && me.role !== "admin") return <p className="text-sm text-red-700">Administrators only.</p>;
  return (
    <div className="space-y-4">
      <PageHero title="Compliance and retention" subtitle="Subjects past their retain-until date. Purge permanently removes photographs, records and related rows. The audit trail is kept." />
      {err && <p className="text-sm text-red-700">{err}</p>}
      <label className="block max-w-md text-sm">Purge reason<input className="input mt-1" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {!rows ? <p className="text-muted">Loading…</p> : rows.length === 0 ? <p className="card text-sm text-muted">No subjects are past their retention date.</p> : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead><tr><th>Subject</th><th>Retain until</th><th>Sessions</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td className="font-mono">{r.id}</td><td>{formatDate(r.retention_until)}</td><td>{r.session_count}</td>
                <td><button type="button" className="btn-secondary !py-1 text-xs" onClick={() => void purge(r.id)}>Purge</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
