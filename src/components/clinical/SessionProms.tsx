"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquareHeart } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatDateTime } from "@/lib/dates";
import { PROM_LIST, promBand, type PromDef, type PromId } from "@/lib/proms";
import type { ModuleId } from "@/lib/types";

interface PromRow { id: string; instrument: PromId; answers: Record<string, number>; score: number; completed_by: string; language: string | null; entered_by: string; created_at: string }

const TONE = { good: "conf-good", mid: "conf-mid", poor: "conf-low" } as const;

/** Patient questionnaires (NOSE, ROE) for one session. Shown for procedures that have a suitable free questionnaire. */
export default function SessionProms({ sessionId, module }: { sessionId: string; module: ModuleId }) {
  const defs = PROM_LIST.filter((d) => d.modules.includes(module));
  const [rows, setRows] = useState<PromRow[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<{ responses: PromRow[] }>(`/api/sessions/${sessionId}/proms`).then((r) => setRows(r.responses)).catch((e) => setErr(e.message)), [sessionId]);
  useEffect(() => { if (defs.length) load(); }, [load, defs.length]);

  return (
    <section id="questionnaires" className="card space-y-3" aria-labelledby="proms-title">
      <div className="flex items-center gap-2">
        <MessageSquareHeart className="size-5 text-brand" aria-hidden />
        <h2 id="proms-title" className="h2">Patient questionnaires</h2>
      </div>
      {defs.length === 0 ? (
        <p className="text-sm text-muted">No free, validated questionnaire is built in for this procedure yet. FACE-Q scales suit most facial procedures, but they need a licence from their owners, so they are not included. Record the patient&apos;s own view in the notes for now.</p>
      ) : (
        <>
          <p className="text-xs text-muted">Ask the patient to answer at each timepoint, ideally before seeing the photographs. Scores are worked out automatically and appear in the tracking report.</p>
          {err && <p className="text-sm text-red-700">{err}</p>}
          <div className="grid gap-4 lg:grid-cols-2">
            {defs.map((d) => <PromCard key={d.id} def={d} sessionId={sessionId} rows={(rows ?? []).filter((r) => r.instrument === d.id)} onSaved={load} />)}
          </div>
          <p className="text-[11px] text-muted">FACE-Q is not included because it needs a licence from its owners. Questionnaire sources: {defs.map((d) => `${d.short}: ${d.citation}`).join(" ")}</p>
        </>
      )}
    </section>
  );
}

function PromCard({ def, sessionId, rows, onSaved }: { def: PromDef; sessionId: string; rows: PromRow[]; onSaved: () => void }) {
  const latest = rows[rows.length - 1];
  const [open, setOpen] = useState(false);
  const [ans, setAns] = useState<Record<string, number>>({});
  const [by, setBy] = useState("patient");
  const [lang, setLang] = useState("English");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const answered = def.items.filter((it) => ans[it.key] !== undefined).length;

  async function submit() {
    setBusy(true); setErr("");
    try {
      await api(`/api/sessions/${sessionId}/proms`, { method: "POST", json: { instrument: def.id, answers: ans, completed_by: by, language: lang } });
      setOpen(false); setAns({}); onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const band = latest ? promBand(def.id, latest.score) : null;
  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-ink">{def.name}</h3>
          <p className="text-xs text-muted">0–100 · {def.higherIsBetter ? "higher means more satisfied" : "higher means worse blockage"}</p>
        </div>
        {latest && band && (
          <div className="text-right">
            <span className={`value-pill ${TONE[band.tone]} font-mono text-base`}>{latest.score}</span>
            <p className="mt-0.5 text-xs font-semibold text-ink">{band.label}</p>
          </div>
        )}
      </div>
      {latest && <p className="mt-1 text-xs text-muted">Latest {formatDateTime(latest.created_at)} · {latest.completed_by === "patient" ? "completed by the patient" : "read aloud by the clinician"} · entered by {latest.entered_by}{rows.length > 1 ? ` · ${rows.length} entries` : ""}</p>}
      {!open ? (
        <button type="button" className="btn-secondary mt-3" onClick={() => setOpen(true)}>{latest ? "Record again" : `Fill in ${def.short}`}</button>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <p className="text-sm font-medium text-ink">{def.stem}</p>
          {def.items.map((it, n) => (
            <fieldset key={it.key} className="rounded-xl bg-[#f7f4fd] p-3">
              <legend className="sr-only">{it.text}</legend>
              <p className="mb-2 text-sm text-ink" aria-hidden><b>{n + 1}.</b> {it.text}</p>
              <div className="flex flex-wrap gap-1.5">
                {it.options.map((o, v) => (
                  <label key={o} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${ans[it.key] === v ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand"}`}>
                    <input type="radio" className="sr-only" name={`${def.id}-${it.key}`} checked={ans[it.key] === v} onChange={() => setAns((a) => ({ ...a, [it.key]: v }))} />
                    {o} <span className="opacity-70">({v})</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="label">Completed by</span>
              <select className="input" value={by} onChange={(e) => setBy(e.target.value)}>
                <option value="patient">The patient</option>
                <option value="clinician_read_aloud">Clinician read it aloud</option>
              </select>
            </label>
            <label className="block"><span className="label">Language used</span>
              <input className="input" value={lang} onChange={(e) => setLang(e.target.value)} />
            </label>
          </div>
          {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn-primary" disabled={busy || answered < def.items.length}>Save {def.short} ({answered} of {def.items.length})</button>
            <button type="button" className="btn-secondary" onClick={() => { setOpen(false); setAns({}); }}>Cancel</button>
          </div>
          <p className="text-[11px] text-muted">{def.terms} {def.bandSource}</p>
        </form>
      )}
    </div>
  );
}
