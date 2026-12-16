"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Activity, ClipboardList, LineChart, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useMe } from "@/lib/client/me";
import { CASE_HISTORY_FIELDS, MONITORING_FIELDS, MONITORING_SCALES } from "@/lib/clinical";
import { dayKey, formatDate } from "@/lib/dates";
import FieldForm from "@/components/clinical/FieldForm";
import RecordCard from "@/components/clinical/RecordCard";
import type { Rec } from "@/components/clinical/SessionRecords";

type Data = Record<string, unknown>;
export interface SubjectClinical { case_history: Rec<Data> | null; case_history_versions: number; monitoring: Rec<Data>[] }

export function useSubjectClinical(subjectId: string) {
  const [data, setData] = useState<SubjectClinical | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<SubjectClinical>(`/api/clinical?subject=${subjectId}`).then(setData).catch((e) => setErr(e.message)), [subjectId]);
  useEffect(() => { load(); }, [load]);
  return { data, err, reload: load };
}

export function CaseHistoryCard({ subjectId, rec, versions, onSaved }: { subjectId: string; rec: Rec<Data> | null; versions: number; onSaved: () => void }) {
  const [v, setV] = useState<Data>(rec?.data ?? {});
  return (
    <RecordCard id="case-history" title="Case history" icon={<ClipboardList className="size-5" />}
      saved={rec ? { by: rec.created_by, at: rec.created_at, versions } : null}
      onSave={async () => { await api("/api/clinical", { method: "POST", json: { subject_id: subjectId, kind: "case_history", data: v } }); onSaved(); }}>
      <p className="text-xs text-muted">Each save is kept as a new version with name and time.</p>
      <FieldForm fields={CASE_HISTORY_FIELDS} value={v} onChange={setV} idPrefix="ch" />
    </RecordCard>
  );
}

const today = () => dayKey(new Date().toISOString()) ?? "";

export function MonitoringCard({ subjectId, entries, onSaved, compact = false }: { subjectId: string; entries: Rec<Data>[]; onSaved: () => void; compact?: boolean }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Data>({ date: today() });
  const [err, setErr] = useState("");
  const sorted = [...entries].sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)));
  const due = sorted.find((e) => e.data.next_review)?.data.next_review as string | undefined;
  async function withdraw(id: string) {
    try { await api(`/api/clinical?id=${id}`, { method: "DELETE" }); onSaved(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <RecordCard id="monitoring" title="Follow-up monitoring" icon={<Activity className="size-5" />}
      actions={<div className="flex flex-wrap gap-2">
        {!compact && <Link href={`/subjects/${subjectId}/tracking`} className="btn-secondary !px-4 !py-2"><LineChart className="size-4" aria-hidden />Tracking</Link>}
        <button type="button" className="btn-accent !px-4 !py-2" onClick={() => setOpen(!open)} aria-expanded={open}><Plus className="size-4" aria-hidden />{open ? "Close" : "Add review"}</button>
      </div>}
      onSave={open ? async () => { await api("/api/clinical", { method: "POST", json: { subject_id: subjectId, kind: "monitoring", data: v } }); setOpen(false); setV({ date: today() }); onSaved(); } : undefined}
      saveLabel="Save review">
      {due && <p className="text-sm">Next review planned: <b className="text-accent-deep">{formatDate(due)}</b></p>}
      {open && <FieldForm fields={MONITORING_FIELDS} value={v} onChange={setV} idPrefix="mon" />}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {sorted.length === 0 ? !open && <p className="text-sm text-muted">No follow-up reviews recorded yet.</p> : (
        <div className="overflow-x-auto">
          <table className="data-table data-table-compact">
            <thead><tr><th>Date</th>{MONITORING_SCALES.map((s) => <th key={s.key}>{s.label}</th>)}<th>Complications</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {sorted.slice(0, compact ? 5 : undefined).map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{formatDate(e.data.date as string)}</td>
                  {MONITORING_SCALES.map((s) => <td key={s.key}>{typeof e.data[s.key] === "number" ? <span className="value-pill">{String(e.data[s.key])}/{s.max}</span> : "—"}</td>)}
                  <td className="text-xs">{Array.isArray(e.data.complications) && e.data.complications.length ? (e.data.complications as string[]).join(", ") : "None"}</td>
                  <td>{(e.created_by === me?.email || me?.role === "admin") && <button type="button" className="icon-btn" aria-label={`Withdraw review of ${formatDate(e.data.date as string)}`} onClick={() => withdraw(e.id)}><Trash2 className="size-4" /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </RecordCard>
  );
}
