"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GitCompare, ImageUp, LineChart, ShieldCheck } from "lucide-react";
import { ModuleIcon } from "@/components/graphics";
import { api } from "@/lib/client/api";
import { MODULES, MODULE_BY_ID, TIMEPOINTS } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";
import { IconTile, PageHero, StatTile } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import PhotoConsentCard from "@/components/clinical/PhotoConsentCard";
import { CaseHistoryCard, MonitoringCard, useSubjectClinical } from "@/components/clinical/SubjectRecords";
import JourneyBar from "@/components/progress/JourneyBar";
import ProgressRing from "@/components/progress/ProgressRing";
import RecoveryTimeline from "@/components/progress/RecoveryTimeline";
import SymmetryMap from "@/components/progress/SymmetryMap";
import { nextAction, summariseSession, timepointLabel, type SubjectProgressRow } from "@/lib/progress/journey";

interface Subject { id: string; age_years: number | null; sex: string; ancestry_region: string | null; family_origin_region: string | null; skin_tone: string | null; previous_surgery: string | null; trauma: string | null; medical_history: string | null; consent_photography: number; consent_research: number; consent_publication: number; consent_at: string | null; retention_until: string | null }
interface Session { id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; created_at: string; image_count: number }

export default function SubjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<{ subject: Subject; sessions: Session[] } | null>(null);
  const [err, setErr] = useState("");
  const search = useSearchParams();
  const tpParam = search.get("tp");
  const [ns, setNs] = useState({ module: "rhinoplasty", timepoint: tpParam && TIMEPOINTS.includes(tpParam) ? tpParam : "pre", days_from_surgery: "", procedure: "", indication: "" });
  const clinical = useSubjectClinical(id);
  const [progress, setProgress] = useState<SubjectProgressRow | null>(null);
  useEffect(() => {
    api<{ subject: Subject; sessions: Session[] }>(`/api/subjects/${id}`).then((r) => {
      setData(r);
      // Follow-up sessions default to the module of the subject's latest session.
      const last = r.sessions[0]?.module;
      if (last) setNs((p) => (p.module === "rhinoplasty" ? { ...p, module: last } : p));
    }).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => { api<SubjectProgressRow>(`/api/progress?subject=${encodeURIComponent(id)}`).then(setProgress).catch(() => {}); }, [id, clinical.data]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { subject_id: id, ...ns, days_from_surgery: ns.days_from_surgery === "" ? undefined : Number(ns.days_from_surgery) } });
      router.push(`/sessions/${r.id}`);
    } catch (e) { setErr((e as Error).message); }
  }

  if (err && !data) return <p className="text-red-700">{err}</p>;
  if (!data) return <p className="text-muted">Loading…</p>;
  const s = data.subject;
  return (
    <div className="space-y-5">
      <PageHero
        title={<span className="font-mono">{s.id}</span>}
        subtitle={`${s.age_years ?? "?"} y · ${s.sex} · ${s.ancestry_region ?? "background not given"} · skin tone ${s.skin_tone ?? "—"}`}
        actions={<>
          <Link href={`/subjects/${id}/tracking`} className="btn-on-dark"><LineChart className="size-4" aria-hidden /> Tracking</Link>
          <Link href={`/subjects/${id}/compare`} className="btn-ghost-dark"><GitCompare className="size-4" aria-hidden /> Compare timepoints</Link>
          <Link href={`/subjects/${id}/import`} className="btn-ghost-dark"><ImageUp className="size-4" aria-hidden /> Import earlier photos</Link>
          <a href={`/api/subjects/${id}/export`} className="btn-ghost-dark">Export all records</a>
        </>}
      />
      <JourneyBar subjectId={id} refreshKey={clinical.data ? 1 : 0} />
      {progress && progress.sessions.length > 0 && <RecoveryTimeline data={progress} />}
      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
        <StatTile tone="blue" label="Age" value={s.age_years === null ? "—" : String(s.age_years)} />
        <StatTile tone="pink" label="Sessions" value={String(data.sessions.length)} />
        <StatTile tone="orange" label="Skin tone" value={s.skin_tone ?? "—"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section id="sessions" className="card text-sm lg:col-span-2">
          <h2 className="h2 mb-1">Sessions</h2>
          {data.sessions.length === 0 ? <p className="text-muted">No sessions yet. Start one below.</p> : data.sessions.map((x) => {
            const pr = progress?.sessions.find((p) => p.id === x.id);
            const sum = pr ? summariseSession(pr) : null;
            const act = pr && sum && !sum.complete ? nextAction(pr, sum) : null;
            return (
              <div key={x.id} className="list-row">
                {sum ? <ProgressRing value={sum.completion} size={44} label={`${Math.round(sum.completion * 100)}% complete`} /> : <span className="module-icon size-11"><ModuleIcon module={x.module} className="size-6" /></span>}
                <div className="min-w-0 flex-1">
                  <Link className="font-semibold text-ink hover:text-brand" href={`/sessions/${x.id}`}>{MODULE_BY_ID[x.module]?.name} · {timepointLabel(x.timepoint)}</Link>
                  <p className="truncate text-xs text-muted"><span className="font-mono">{x.id}</span> · day {x.days_from_surgery ?? "—"} · {formatDate(x.created_at)}{sum ? ` · ${sum.captured}/${sum.required} views · ${sum.signed ? "signed" : "not signed"}` : ""}</p>
                </div>
                {act ? <Link href={act.href} className="value-pill hidden whitespace-nowrap hover:bg-brand hover:text-white sm:inline-flex">{act.label}</Link> : <span className="value-pill">{x.image_count}</span>}
              </div>
            );
          })}
        </section>
        <section id="consent" className="card space-y-2 text-sm">
          <h2 className="h2">Consent & history</h2>
          <PhotoConsentCard subjectId={id} />
          <div className="list-row">
            <IconTile icon={ShieldCheck} tone="pink" />
            <div className="flex-1">Research data <b>{s.consent_research ? "Yes" : "No"}</b></div>
          </div>
          <p className="text-muted">Recorded {formatDate(s.consent_at)} · retain until {formatDate(s.retention_until)}</p>
          <p><span className="label">Previous surgery</span>{s.previous_surgery || "—"}</p>
          <p><span className="label">Trauma</span>{s.trauma || "—"}</p>
          <p><span className="label">Medical history</span>{s.medical_history || "—"}</p>
        </section>
      </div>
      {clinical.data && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <CaseHistoryCard key={clinical.data.case_history?.id ?? "new"} subjectId={id} rec={clinical.data.case_history} versions={clinical.data.case_history_versions} onSaved={clinical.reload} />
          <MonitoringCard subjectId={id} entries={clinical.data.monitoring} onSaved={clinical.reload} />
        </div>
      )}
      {clinical.err && <p className="text-sm text-red-700">{clinical.err}</p>}
      {data.sessions.length > 0 && <SymmetryMap subjectId={id} />}
      <form onSubmit={create} id="new-session" className="card grid gap-3 sm:grid-cols-5">
        <h2 className="h2 sm:col-span-5">New session</h2>
        <label className="block"><span className="label">Module</span><select className="input" value={ns.module} onChange={(e) => setNs({ ...ns, module: e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}{m.status !== "active" ? ` (${m.status})` : ""}</option>)}</select></label>
        <label className="block"><span className="label">Timepoint</span><select className="input" value={ns.timepoint} onChange={(e) => setNs({ ...ns, timepoint: e.target.value })}>{TIMEPOINTS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="block"><span className="label">Days from surgery</span><input className="input" type="number" value={ns.days_from_surgery} onChange={(e) => setNs({ ...ns, days_from_surgery: e.target.value })} /></label>
        <label className="block"><span className="label">Procedure</span><input className="input" value={ns.procedure} onChange={(e) => setNs({ ...ns, procedure: e.target.value })} /></label>
        <label className="block"><span className="label">Indication</span><input className="input" value={ns.indication} onChange={(e) => setNs({ ...ns, indication: e.target.value })} /></label>
        <div className="sm:col-span-5"><button className="btn-primary">Start session</button> {err && <span className="ml-2 text-sm text-red-700">{err}</span>}</div>
      </form>
      <AdminDelete subjectId={id} />
    </div>
  );
}

function AdminDelete({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  async function del() {
    if (!reason.trim()) { setErr("A reason is required"); return; }
    if (!confirm(`Permanently delete ${subjectId} and all related files?`)) return;
    try {
      await api(`/api/subjects/${subjectId}`, { method: "DELETE", json: { reason } });
      router.push("/subjects");
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section className="card space-y-2 border-red-200">
      <h2 className="h2 text-red-800">Delete subject (admin)</h2>
      <p className="text-xs text-muted">Permanently removes photographs, uploaded records, notes, questionnaires, landmarks and counselling records. The audit trail is kept.</p>
      <input className="input" placeholder="Reason for deletion" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button type="button" className="btn-secondary" onClick={() => void del()}>Delete subject</button>
      {err && <p className="text-sm text-red-700">{err}</p>}
    </section>
  );
}
