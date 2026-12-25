"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Printer, ShieldAlert, Signature } from "lucide-react";
import { api, imageUrl } from "@/lib/client/api";
import { canDecide, useMe } from "@/lib/client/me";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import { findReferences, rangePosition, refValueText, rowToRange, type ReferenceRow } from "@/lib/reference/india";
import { ASSESSMENT_FIELDS, CASE_HISTORY_FIELDS, describeFields, type InvestigationsData, type NoteData, type RecommendationsData } from "@/lib/clinical";
import { formatDate, formatDateTime } from "@/lib/dates";
import { aiLabel } from "@/lib/settings";
import { SIGN_STATEMENT, shortHash, type SessionReport, type Signoff } from "@/lib/report";
import type { ModuleId, ReferenceRange, ViewId } from "@/lib/types";
import { formatValue } from "@/components/MeasurementTable";
import { useBreadcrumb } from "@/components/AppShell";
import { FactList, ReportFooter, ReportHeader, ReportSection } from "@/components/report/ReportParts";

const SEX_TEXT: Record<string, string> = { M: "Male", F: "Female", other: "Other", unspecified: "Not stated" };

export default function SessionReportPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const [r, setR] = useState<SessionReport | null>(null);
  const [refs, setRefs] = useState<ReferenceRange[]>([]);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<SessionReport>(`/api/sessions/${id}/report`).then(setR).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { void load(); api<ReferenceRow[]>("/api/references").then((x) => setRefs(x.map(rowToRange))).catch(() => {}); }, [load]);
  useBreadcrumb(r ? [{ label: "Subjects", href: "/subjects" }, { label: r.content.subject.id, href: `/subjects/${r.content.subject.id}` }, { label: "Session", href: `/sessions/${id}` }, { label: "Report" }] : null);

  if (err) return <p role="alert" className="card text-red-700">{err}</p>;
  if (!r) return <p className="card text-muted">Preparing the report…</p>;

  const c = r.content;
  const mod = MODULE_BY_ID[c.session.module as ModuleId];
  const sex = c.subject.sex === "M" || c.subject.sex === "F" ? c.subject.sex : undefined;
  const active = r.signoffs.filter((s) => !s.revoked_at);
  const current = active.filter((s) => !s.changed);
  const state = current.length ? "signed" : active.length ? "changed" : "unsigned";
  const findingLabel = (k: string) => mod?.findings.find((f) => f.key === k)?.label ?? k;
  const inv = (c.investigations?.data ?? {}) as InvestigationsData;
  const invRows = Object.entries(inv).filter(([, e]) => e.status !== "Not needed");
  const recs = c.recommendations?.data as RecommendationsData | undefined;
  const assess = c.assessment?.data ?? {};
  const measured = c.images.filter((i) => i.results.some((m) => m.value !== null || m.normalised));

  return (
    <div className="space-y-4">
      <div className="report-toolbar no-print">
        <Link href={`/sessions/${id}`} className="btn-secondary"><ArrowLeft className="size-4" aria-hidden />Back to session</Link>
        <button type="button" className="btn-accent" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Save as PDF or print</button>
        <StatusPill state={state} />
      </div>

      <article className="report-sheet" aria-label="Session report">
        <ReportHeader
          title={`Session report · ${mod?.name ?? c.session.module}`}
          subtitle={<>Subject <b className="text-ink">{c.subject.id}</b> · Session {c.session.id} · {formatDate(c.session.created_at)}</>}
          settings={r.settings}
          right={<div className="hidden text-right text-[11px] text-muted sm:block print:block">Report code<br /><span className="font-mono text-ink">{shortHash(r.hash)}</span></div>}
        />

        <ReportSection title="Session details">
          <FactList items={[
            { label: "Timepoint", value: c.session.timepoint + (c.session.days_from_surgery !== null ? ` (day ${c.session.days_from_surgery})` : "") },
            ...(c.session.procedure ? [{ label: "Procedure", value: c.session.procedure }] : []),
            ...(c.session.indication ? [{ label: "Indication", value: c.session.indication }] : []),
            { label: "Age and sex", value: [c.subject.age_years !== null ? `${c.subject.age_years} years` : null, c.subject.sex ? SEX_TEXT[c.subject.sex] : null].filter(Boolean).join(", ") || "—" },
            { label: "Consent", value: [c.subject.consent_photography ? "photography" : null, c.subject.consent_research ? "research" : null, c.subject.consent_publication ? "publication" : null].filter(Boolean).join(", ") || "none recorded" },
          ]} />
        </ReportSection>

        {c.images.length > 0 && (
          <ReportSection title="Photographs">
            <div className="report-photos">
              {c.images.map((i) => (
                <figure key={i.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(i.id)} alt={`${VIEW_LABELS[i.view as ViewId] ?? i.view} photograph`} />
                  <figcaption>{VIEW_LABELS[i.view as ViewId] ?? i.view}{i.source === "import" ? ` · imported, retrospective (taken ${formatDate(i.captured_at)})` : i.source === "upload" ? " · uploaded photo" : i.quality_passed ? "" : " · quality override"}</figcaption>
                </figure>
              ))}
            </div>
            {c.images.some((i) => i.source === "import") && <p className="mt-2 text-xs text-muted">Photos marked imported, retrospective were taken before or outside FaceMetrics guided capture and were imported later for measurement. Their quality checks are for information only.</p>}
          </ReportSection>
        )}

        <ReportSection title="Measurements">
          {measured.length === 0 ? <p className="text-sm text-muted">No measurements yet.</p> : measured.map((img) => (
            <div key={img.id} className="mb-3 overflow-x-auto">
              <p className="mb-1 text-xs font-semibold text-ink">{VIEW_LABELS[img.view as ViewId] ?? img.view}</p>
              <table className="report-table">
                <thead><tr><th>Measurement</th><th className="num">Value</th><th>Reference</th><th className="num">z</th></tr></thead>
                <tbody>
                  {img.results.filter((m) => m.value !== null || m.normalised).map((m) => {
                    const all = m.value === null ? [] : findReferences(m.id, sex, refs).filter((x) => x.unit === m.unit);
                    const ref = all.find((x) => x.mean !== undefined && x.sd) ?? all[0];
                    const z = ref && ref.mean !== undefined && ref.sd && m.value !== null ? (m.value - ref.mean) / ref.sd : null;
                    const pos = ref ? rangePosition(m.value, ref) : null;
                    return (
                      <tr key={m.id}>
                        <td>{m.name}{m.side !== "midline" && m.side !== "bilateral" ? ` (${m.side})` : ""}{m.confidence < 0.6 ? <span className="text-orange-800"> · low confidence</span> : null}</td>
                        <td className="num">{formatValue(m)}</td>
                        <td>{ref ? `${ref.kind === "ideal" ? "Ideal " : ""}${refValueText(ref)}${pos ? ` (${pos})` : ""} · ${ref.book ?? ref.population}` : "—"}</td>
                        <td className="num">{z !== null ? z.toFixed(1) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
          <p className="text-[11px] text-muted">z is how many standard deviations the value lies from the reference mean. It describes difference from a population, not an ideal.</p>
        </ReportSection>

        <ReportSection title="Clinical findings">
          <FactList items={c.findings.map((f) => ({ label: findingLabel(f.key), value: f.value === "true" ? "Yes" : f.value === "false" ? "No" : f.value }))} />
        </ReportSection>

        <ReportSection title="Case history">
          <FactList items={c.case_history ? describeFields(CASE_HISTORY_FIELDS, c.case_history.data) : []} />
        </ReportSection>

        <ReportSection title="Investigations">
          {invRows.length === 0 ? <p className="text-sm text-muted">None advised.</p> : (
            <table className="report-table">
              <thead><tr><th>Investigation</th><th>Status</th><th>Date</th><th>Result</th></tr></thead>
              <tbody>{invRows.map(([name, e]) => <tr key={name}><td>{name.replace(/^Other: /, "")}</td><td>{e.status}</td><td>{e.date ? formatDate(e.date) : "—"}</td><td>{e.result || "—"}</td></tr>)}</tbody>
            </table>
          )}
        </ReportSection>

        <ReportSection title="Assessment">
          {assess.ai_assisted ? <p className="report-banner mb-2 mt-0"><b>{aiLabel(r.settings.mode)}.</b> Text first drafted by AI and edited by the clinician.</p> : null}
          <FactList items={describeFields(ASSESSMENT_FIELDS.filter((f) => f.key !== "ai_assisted"), assess)} empty="Assessment not yet written." />
        </ReportSection>

        <ReportSection title="Recommendations">
          {!recs || (!recs.selected?.length && !recs.other) ? <p className="text-sm text-muted">None recorded.</p> : (
            <>
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-ink">{recs.selected.map((x) => <li key={x}>{x.replace(/^Other: /, "")}</li>)}</ul>
              {recs.other && <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{recs.other}</p>}
              {recs.follow_up_date && <p className="mt-2 text-sm text-ink">Next follow-up: <b>{formatDate(recs.follow_up_date)}</b></p>}
            </>
          )}
        </ReportSection>

        {c.counselling?.length > 0 && (
          <ReportSection title="Counselling simulations">
            <p className="mb-2 text-xs text-muted">Simulation — visual counselling aid, not a surgical prediction.</p>
            {c.counselling.map((x) => (
              <div key={x.id} className="mb-2 text-sm">
                <p className="font-semibold">{x.title} · v{x.version}</p>
                {x.notes && <p className="whitespace-pre-wrap">{x.notes}</p>}
              </div>
            ))}
          </ReportSection>
        )}

        {c.notes.length > 0 && (
          <ReportSection title="Clinical notes">
            <ol className="space-y-2">
              {c.notes.map((n) => {
                const d = n.data as unknown as NoteData;
                return (
                  <li key={n.id} className="text-sm">
                    <p className="text-[11px] text-muted">{n.created_by} · {formatDateTime(n.created_at)}{d.source ? ` · from ${d.source.name}` : ""}</p>
                    <p className="whitespace-pre-wrap text-ink">{d.text}</p>
                  </li>
                );
              })}
            </ol>
          </ReportSection>
        )}

        <ReportSection title="Clinician sign-off" id="signoff">
          {active.length === 0 && <p className="text-sm text-muted">Not yet signed.</p>}
          <div className="space-y-2">
            {r.signoffs.map((s) => <SignCard key={s.id} s={s} sessionId={id} canWithdraw={!s.revoked_at && (s.signer_email === me?.email || me?.role === "admin")} onDone={load} />)}
          </div>
          {canDecide(me) && !current.some((s) => s.signer_email === me?.email) && (
            <SignForm sessionId={id} hasAssessment={!!c.assessment} changed={active.some((s) => s.signer_email === me?.email)} onSigned={load} />
          )}
        </ReportSection>

        <ReportFooter footer={r.settings.report_footer} generated={`Report code ${r.hash.slice(0, 16)} · printed ${formatDateTime(r.generated_at)} by ${r.generated_by}`} />
      </article>
    </div>
  );
}

function StatusPill({ state }: { state: "signed" | "changed" | "unsigned" }) {
  if (state === "signed") return <span className="status-pill is-signed"><BadgeCheck className="size-4" aria-hidden />Signed</span>;
  if (state === "changed") return <span className="status-pill is-changed"><ShieldAlert className="size-4" aria-hidden />Changed since signing</span>;
  return <span className="status-pill is-unsigned"><Signature className="size-4" aria-hidden />Not signed yet</span>;
}

function SignCard({ s, sessionId, canWithdraw, onDone }: { s: Signoff; sessionId: string; canWithdraw: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const state = s.revoked_at ? "revoked" : s.changed ? "changed" : "valid";
  async function withdraw() {
    setErr("");
    try { await api(`/api/sessions/${sessionId}/signoff`, { method: "DELETE", json: { signoff_id: s.id, reason } }); onDone(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="sign-card" data-state={state}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {s.signature_png && !s.revoked_at ? <img src={s.signature_png} alt={`Signature of ${s.signer_name}`} /> : <Signature className="size-8 shrink-0 text-brand" aria-hidden />}
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-ink">{s.signer_name}{s.designation ? `, ${s.designation}` : ""}</p>
        <p className="text-xs text-muted">{s.registration_no ? `Reg. no. ${s.registration_no} · ` : ""}{s.signer_role} · signed {formatDateTime(s.signed_at)} · code {shortHash(s.report_hash)}</p>
        <p className="mt-1 text-xs text-ink">“{s.statement}”</p>
        {state === "changed" && <p className="mt-1 text-xs font-semibold text-orange-800">The report has changed since this signature. It needs signing again.</p>}
        {state === "revoked" && <p className="mt-1 text-xs text-muted">Withdrawn {formatDateTime(s.revoked_at)}: {s.revoked_reason}</p>}
        {canWithdraw && (
          <div className="no-print mt-2">
            {!open ? <button type="button" className="text-xs font-semibold text-brand underline" onClick={() => setOpen(true)}>Withdraw signature</button> : (
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[200px] flex-1"><label className="label" htmlFor={`why-${s.id}`}>Reason</label><input id={`why-${s.id}`} className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
                <button type="button" className="btn-secondary" disabled={!reason.trim()} onClick={withdraw}>Withdraw</button>
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
              </div>
            )}
            {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function SignForm({ sessionId, hasAssessment, changed, onSigned }: { sessionId: string; hasAssessment: boolean; changed: boolean; onSigned: () => void }) {
  const [pw, setPw] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function sign(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try { await api(`/api/sessions/${sessionId}/signoff`, { method: "POST", json: { password: pw, confirm: ok } }); setPw(""); setOk(false); onSigned(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (!hasAssessment) return <p className="no-print mt-3 text-sm text-muted">Write the assessment on the session page before signing.</p>;
  return (
    <form className="no-print mt-3 space-y-3 rounded-2xl border border-line bg-[#faf8ff] p-4" onSubmit={sign}>
      <p className="text-sm font-semibold text-ink">{changed ? "Sign the updated report" : "Sign this report"}</p>
      <label className="check-row items-start">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <span className="text-sm text-ink">{SIGN_STATEMENT}</span>
      </label>
      <div className="max-w-xs">
        <label className="label" htmlFor="sign-pw">Your password</label>
        <input id="sign-pw" type="password" autoComplete="current-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <p className="text-xs text-muted">Your name, designation and registration number come from your Account page. <Link className="link" href="/account#profile">Check them</Link>.</p>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={!ok || busy}><Signature className="size-4" aria-hidden />{busy ? "Signing…" : "Sign report"}</button>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      </div>
    </form>
  );
}
