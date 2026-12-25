"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, ShieldOff, ShieldX } from "lucide-react";
import { api } from "@/lib/client/api";
import { canDecide, useMe } from "@/lib/client/me";
import { CONSENT_SCOPES, STATUS_LABEL, type ConsentEntry, type ConsentNow, type ConsentScope, type ConsentStatus } from "@/lib/consent";
import { formatDate, formatDateTime } from "@/lib/dates";

interface Data { history: ConsentEntry[]; current: Record<ConsentScope, ConsentNow> }

const TONE: Record<ConsentStatus, string> = { given: "conf-good", declined: "conf-mid", withdrawn: "conf-low" };
const ICON = { given: ShieldCheck, declined: ShieldX, withdrawn: ShieldOff };

/** Separate consent for clinical care, teaching and publication, with who recorded it and when, and the full history. */
export default function PhotoConsentCard({ subjectId, onChanged }: { subjectId: string; onChanged?: () => void }) {
  const me = useMe();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const load = useCallback(() => api<Data>(`/api/subjects/${subjectId}/consent`).then(setD).catch((e) => setErr(e.message)), [subjectId]);
  useEffect(() => { load(); }, [load]);

  if (!d) return <p className={err ? "text-sm text-red-700" : "text-sm text-muted"}>{err || "Loading consent…"}</p>;
  return (
    <div className="space-y-2" aria-labelledby="photo-consent-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="photo-consent-title" className="font-semibold text-ink">Photo consent</h3>
        {!editing && canDecide(me) && <button type="button" className="btn-secondary !px-3 !py-1 !text-xs" onClick={() => setEditing(true)}>Update consent</button>}
      </div>
      {!editing ? CONSENT_SCOPES.map((s) => {
        const c = d.current[s.id];
        const Icon = ICON[c.status];
        return (
          <div key={s.id} className="list-row items-start">
            <Icon className={`mt-0.5 size-5 shrink-0 ${c.status === "given" ? "text-emerald-700" : c.status === "withdrawn" ? "text-red-700" : "text-amber-700"}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="font-medium text-ink">{s.label}</span><span className={`value-pill ${TONE[c.status]}`}>{STATUS_LABEL[c.status]}</span></div>
              <p className="text-xs text-muted">{c.entry
                ? <>{c.entry.signed_on ? `Signed ${formatDate(c.entry.signed_on)} · ` : ""}recorded by {c.entry.recorded_by}, {formatDateTime(c.entry.recorded_at)}{c.entry.form_ref ? ` · form ${c.entry.form_ref}` : ""}</>
                : s.id === "teaching" ? "Not asked at registration." : "As recorded at registration."}</p>
            </div>
          </div>
        );
      }) : <ConsentForm subjectId={subjectId} current={d.current} onDone={(changed) => { setEditing(false); if (changed) { load(); onChanged?.(); } }} />}
      {d.history.length > 0 && (
        <div>
          <button type="button" className="link text-xs" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>{showHistory ? "Hide" : "Show"} consent history ({d.history.length})</button>
          {showHistory && (
            <ul className="mt-1 space-y-1 text-xs text-muted">
              {[...d.history].reverse().map((h) => (
                <li key={h.id}>{formatDateTime(h.recorded_at)} · <b className="text-ink">{CONSENT_SCOPES.find((s) => s.id === h.scope)?.label}</b>: {STATUS_LABEL[h.status]}{h.signed_on ? `, signed ${formatDate(h.signed_on)}` : ""} · {h.recorded_by}{h.note ? ` · ${h.note}` : ""}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ConsentForm({ subjectId, current, onDone }: { subjectId: string; current: Record<ConsentScope, ConsentNow>; onDone: (changed: boolean) => void }) {
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [v, setV] = useState<Record<ConsentScope, ConsentStatus>>({ clinical: current.clinical.status, teaching: current.teaching.status, publication: current.publication.status, research: current.research.status });
  const [signed, setSigned] = useState(today);
  const [formRef, setFormRef] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const changed = CONSENT_SCOPES.filter((s) => v[s.id] !== current[s.id].status || !current[s.id].entry);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      await api(`/api/subjects/${subjectId}/consent`, { method: "POST", json: { entries: changed.map((s) => ({ scope: s.id, status: v[s.id], signed_on: signed, form_ref: formRef, note })) } });
      onDone(true);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form className="space-y-3 rounded-2xl bg-[#f7f4fd] p-3" onSubmit={save}>
      <p className="text-xs text-muted">Record what the patient agreed to on the signed consent form. Each part is separate: the patient can agree to clinical photos without agreeing to teaching or publication.</p>
      {CONSENT_SCOPES.map((s) => (
        <fieldset key={s.id}>
          <legend className="text-sm font-semibold text-ink">{s.label}</legend>
          <p className="mb-1 text-xs text-muted">{s.help}</p>
          <div className="flex flex-wrap gap-1.5">
            {(["given", "declined", "withdrawn"] as ConsentStatus[]).map((st) => (
              <label key={st} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium ${v[s.id] === st ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand"}`}>
                <input type="radio" className="sr-only" name={`consent-${s.id}`} checked={v[s.id] === st} onChange={() => setV((x) => ({ ...x, [s.id]: st }))} />{STATUS_LABEL[st]}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block"><span className="label">Date the form was signed</span><input className="input" type="date" max={today} value={signed} onChange={(e) => setSigned(e.target.value)} required /></label>
        <label className="block"><span className="label">Consent form number (optional)</span><input className="input" value={formRef} onChange={(e) => setFormRef(e.target.value)} /></label>
      </div>
      <label className="block"><span className="label">Note (optional)</span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. patient asked that the face is not shown online" /></label>
      {v.clinical !== "given" && current.clinical.status === "given" && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Without clinical consent, no new photos or sessions can be added for this patient. Existing photos stay in the record.</p>}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy || changed.length === 0}>{busy ? "Saving…" : "Save consent"}</button>
        <button type="button" className="btn-secondary" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </form>
  );
}
