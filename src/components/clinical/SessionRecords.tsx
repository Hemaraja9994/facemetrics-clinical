"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, FlaskConical, ListChecks, NotebookPen, Plus, Stethoscope, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { canDecide, useMe } from "@/lib/client/me";
import {
  ASSESSMENT_FIELDS, INVESTIGATION_STATUSES, investigationList, recommendationList,
  type InvestigationsData, type InvestigationStatus, type NoteData, type RecommendationsData,
} from "@/lib/clinical";
import { formatDateTime } from "@/lib/dates";
import type { ModuleId } from "@/lib/types";
import FieldForm from "@/components/clinical/FieldForm";
import RecordCard from "@/components/clinical/RecordCard";
import DictateButton, { DictationLanguagePicker } from "@/components/clinical/DictateButton";
import AiDraftButton from "@/components/clinical/AiDraftButton";
import RecordUpload from "@/components/clinical/RecordUpload";
import { useAppSettings } from "@/lib/client/settings";
import { aiLabel } from "@/lib/settings";

export interface Rec<T> { id: string; data: T; created_by: string; created_at: string }
export interface SessionClinical {
  investigations: Rec<InvestigationsData> | null;
  assessment: Rec<Record<string, unknown>> | null;
  recommendations: Rec<RecommendationsData> | null;
  notes: Rec<NoteData>[];
}

export function useSessionClinical(sessionId: string) {
  const [data, setData] = useState<SessionClinical | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<SessionClinical>(`/api/clinical?session=${sessionId}`).then(setData).catch((e) => setErr(e.message)), [sessionId]);
  useEffect(() => { load(); }, [load]);
  return { data, err, reload: load };
}

const save = (session_id: string, kind: string, data: unknown, extra?: Record<string, unknown>) => api("/api/clinical", { method: "POST", json: { session_id, kind, data, ...extra } });
const savedOf = (r: Rec<unknown> | null) => (r ? { by: r.created_by, at: r.created_at } : null);

export default function SessionRecords({ sessionId, module }: { sessionId: string; module: ModuleId }) {
  const { data, err, reload } = useSessionClinical(sessionId);
  const me = useMe();
  if (err) return <p className="text-sm text-red-700">{err}</p>;
  if (!data) return <p className="text-sm text-muted">Loading clinical record…</p>;
  return (
    <>
      <Investigations key={`inv-${data.investigations?.id ?? "new"}`} sessionId={sessionId} module={module} rec={data.investigations} onSaved={reload} />
      <Assessment key={`as-${data.assessment?.id ?? "new"}`} sessionId={sessionId} rec={data.assessment} onSaved={reload} canSave={canDecide(me)} />
      <Recommendations key={`rc-${data.recommendations?.id ?? "new"}`} sessionId={sessionId} module={module} rec={data.recommendations} onSaved={reload} canSave={canDecide(me)} />
      <Notes sessionId={sessionId} notes={data.notes} onSaved={reload} myEmail={me?.email} isAdmin={me?.role === "admin"} />
    </>
  );
}

function Investigations({ sessionId, module, rec, onSaved }: { sessionId: string; module: ModuleId; rec: Rec<InvestigationsData> | null; onSaved: () => void }) {
  const [v, setV] = useState<InvestigationsData>(rec?.data ?? {});
  const [custom, setCustom] = useState("");
  const names = [...investigationList(module), ...Object.keys(v).filter((k) => k.startsWith("Other: "))];
  const set = (name: string, patch: Partial<{ status: InvestigationStatus; date: string; result: string }>) => {
    const cur = v[name] ?? { status: "Advised" as InvestigationStatus };
    setV({ ...v, [name]: { ...cur, ...patch } });
  };
  const clear = (name: string) => { const n = { ...v }; delete n[name]; setV(n); };
  const used = names.filter((n) => v[n]);
  return (
    <RecordCard id="investigations" title="Investigations" icon={<FlaskConical className="size-5" />} saved={savedOf(rec)}
      onSave={async () => { await save(sessionId, "investigations", v); onSaved(); }}
      actions={<span className="value-pill">{used.length} recorded</span>}>
      <p className="text-xs text-muted">Tick a test to record it, then set whether it is advised or done, with the date and result.</p>
      <ul className="divide-y divide-line">
        {names.map((n, i) => {
          const e = v[n];
          return (
            <li key={n} className="py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <label className="check-row min-w-0 flex-1">
                  <input type="checkbox" checked={!!e} onChange={(ev) => (ev.target.checked ? set(n, {}) : clear(n))} />
                  <span className="font-medium text-ink">{n}</span>
                </label>
                {e && (
                  <div className="seg seg-sm" role="radiogroup" aria-label={`${n} status`}>
                    {INVESTIGATION_STATUSES.map((s) => <button key={s} type="button" role="radio" aria-checked={e.status === s} onClick={() => set(n, { status: s })}>{s}</button>)}
                  </div>
                )}
              </div>
              {e && e.status !== "Not needed" && (
                <div className="mt-2 grid gap-2 pl-7 sm:grid-cols-[160px_1fr]">
                  <input type="date" className="input" aria-label={`${n} date`} value={e.date ?? ""} onChange={(ev) => set(n, { date: ev.target.value || undefined })} />
                  <input className="input" aria-label={`${n} result`} placeholder={e.status === "Done" ? "Result" : "Reason or instructions"} value={e.result ?? ""} onChange={(ev) => set(n, { result: ev.target.value })} id={`inv-${i}`} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input min-w-0 flex-1" aria-label="Add another investigation" placeholder="Add another investigation" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={100} />
        <button type="button" className="btn-secondary shrink-0" disabled={!custom.trim()} onClick={() => { set(`Other: ${custom.trim()}`, {}); setCustom(""); }}><Plus className="size-4" aria-hidden />Add</button>
      </div>
    </RecordCard>
  );
}

function Assessment({ sessionId, rec, onSaved, canSave }: { sessionId: string; rec: Rec<Record<string, unknown>> | null; onSaved: () => void; canSave: boolean }) {
  const [v, setV] = useState<Record<string, unknown>>(rec?.data ?? {});
  const [draftId, setDraftId] = useState<string | null>(null);
  const settings = useAppSettings();
  return (
    <RecordCard id="assessment" title="Assessment and diagnosis" icon={<Stethoscope className="size-5" />} saved={savedOf(rec)}
      onSave={async () => { await save(sessionId, "assessment", v, draftId ? { ai_draft_id: draftId } : undefined); onSaved(); }} canSave={canSave}
      readOnlyNote="A surgeon or admin records the assessment."
      actions={canSave ? <AiDraftButton sessionId={sessionId} onDraft={(d, id) => { setV({ ...v, ...d, ai_assisted: true }); setDraftId(id); }} /> : undefined}>
      {v.ai_assisted === true && <p className="ai-note"><b>{aiLabel(settings?.mode ?? "research")}.</b> Read and edit every line before saving. The clinician is responsible for the assessment.</p>}
      <FieldForm fields={ASSESSMENT_FIELDS.filter((f) => f.key !== "ai_assisted")} value={v} onChange={setV} idPrefix="as" disabled={!canSave} columns={1} />
    </RecordCard>
  );
}

function Recommendations({ sessionId, module, rec, onSaved, canSave }: { sessionId: string; module: ModuleId; rec: Rec<RecommendationsData> | null; onSaved: () => void; canSave: boolean }) {
  const [v, setV] = useState<RecommendationsData>(rec?.data ?? { selected: [] });
  const list = recommendationList(module);
  const moduleCount = list.length - recommendationList(null).length;
  const toggle = (o: string, on: boolean) => setV({ ...v, selected: on ? [...v.selected, o] : v.selected.filter((x) => x !== o) });
  const group = (items: string[], title: string) => (
    <fieldset>
      <legend className="label">{title}</legend>
      <div className="check-grid">
        {items.map((o) => (
          <label key={o} className="check-pill">
            <input type="checkbox" disabled={!canSave} checked={v.selected.includes(o)} onChange={(e) => toggle(o, e.target.checked)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <RecordCard id="recommendations" title="Recommendations" icon={<ListChecks className="size-5" />} saved={savedOf(rec)}
      onSave={async () => { await save(sessionId, "recommendations", v); onSaved(); }} canSave={canSave}
      readOnlyNote="A surgeon or admin records recommendations."
      actions={<span className="value-pill">{v.selected.length} selected</span>}>
      <p className="text-xs text-muted">Options for the clinician to choose from. Nothing here is selected by the app.</p>
      {group(list.slice(0, moduleCount), "For this procedure")}
      {group(list.slice(moduleCount), "General")}
      <div className="grid gap-3 md:grid-cols-[1fr_200px]">
        <div>
          <div className="flex items-end justify-between gap-2"><label className="label" htmlFor="rec-other">Other recommendations</label>{canSave && <DictateButton label="Other recommendations" onText={(t) => setV({ ...v, other: [v.other, t].filter(Boolean).join(" ") })} />}</div>
          <textarea id="rec-other" className="input min-h-[70px]" disabled={!canSave} value={v.other ?? ""} onChange={(e) => setV({ ...v, other: e.target.value })} />
        </div>
        <label className="block"><span className="label">Next follow-up</span><input type="date" className="input" disabled={!canSave} value={v.follow_up_date ?? ""} onChange={(e) => setV({ ...v, follow_up_date: e.target.value || undefined })} /></label>
      </div>
    </RecordCard>
  );
}

function Notes({ sessionId, notes, onSaved, myEmail, isAdmin }: { sessionId: string; notes: Rec<NoteData>[]; onSaved: () => void; myEmail?: string; isAdmin: boolean }) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<NoteData["source"]>();
  const [err, setErr] = useState("");
  async function add() {
    setErr("");
    try { await save(sessionId, "note", { text, source }); setText(""); setSource(undefined); onSaved(); } catch (e) { setErr((e as Error).message); }
  }
  async function withdraw(id: string) {
    try { await api(`/api/clinical?id=${id}`, { method: "DELETE" }); onSaved(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <RecordCard id="notes" title="Clinical notes and records" icon={<NotebookPen className="size-5" />} actions={<span className="value-pill">{notes.length} {notes.length === 1 ? "note" : "notes"}</span>}>
      <div className="flex justify-end"><DictationLanguagePicker /></div>
      <RecordUpload sessionId={sessionId} onText={(t, src) => { setText((cur) => [cur, t].filter(Boolean).join("\n\n")); setSource(src); }} />
      <div>
        <div className="flex items-end justify-between gap-2"><label className="label" htmlFor="note-text">New note</label><DictateButton label="New note" onText={(t) => setText((cur) => [cur, t].filter(Boolean).join(" "))} /></div>
        <textarea id="note-text" className="input min-h-[110px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type, dictate, or drop a record above to read its text into this note." />
        {source && <p className="mt-1 text-xs text-muted">From uploaded record: <b>{source.name}</b> <button type="button" className="underline" onClick={() => setSource(undefined)}>unlink</button></p>}
        <div className="mt-2 flex items-center gap-3">
          <button type="button" className="btn-primary" disabled={!text.trim()} onClick={add}><ClipboardCheck className="size-4" aria-hidden />Add note</button>
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        </div>
      </div>
      {notes.length > 0 && (
        <ol className="space-y-2">
          {[...notes].reverse().map((n) => (
            <li key={n.id} className="note-item">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] text-muted">{n.created_by} · {formatDateTime(n.created_at)}{n.data.source ? <> · from <a className="link" href={`/api/attachments/${n.data.source.attachment_id}/file`} target="_blank" rel="noreferrer">{n.data.source.name}</a></> : null}</p>
                {(n.created_by === myEmail || isAdmin) && <button type="button" className="icon-btn" aria-label="Withdraw note" title="Withdraw note" onClick={() => withdraw(n.id)}><Trash2 className="size-4" /></button>}
              </div>
              <p className="whitespace-pre-wrap text-sm text-ink">{n.data.text}</p>
            </li>
          ))}
        </ol>
      )}
    </RecordCard>
  );
}
