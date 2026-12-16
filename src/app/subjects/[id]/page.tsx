"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GitCompare, ImageUp, LineChart, ShieldCheck } from "lucide-react";
import { ModuleIcon } from "@/components/graphics";
import { api } from "@/lib/client/api";
import { MODULES, MODULE_BY_ID, TIMEPOINTS } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";
import { IconTile, PageHero, StatTile } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { CaseHistoryCard, MonitoringCard, useSubjectClinical } from "@/components/clinical/SubjectRecords";

interface Subject { id: string; age_years: number | null; sex: string; ancestry_region: string | null; family_origin_region: string | null; skin_tone: string | null; previous_surgery: string | null; trauma: string | null; medical_history: string | null; consent_photography: number; consent_research: number; consent_publication: number; consent_at: string | null; retention_until: string | null }
interface Session { id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; created_at: string; image_count: number }

export default function SubjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<{ subject: Subject; sessions: Session[] } | null>(null);
  const [err, setErr] = useState("");
  const [ns, setNs] = useState({ module: "rhinoplasty", timepoint: "pre", days_from_surgery: "", procedure: "", indication: "" });
  const clinical = useSubjectClinical(id);
  useEffect(() => { api<{ subject: Subject; sessions: Session[] }>(`/api/subjects/${id}`).then(setData).catch((e) => setErr(e.message)); }, [id]);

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
        </>}
      />
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatTile tone="blue" label="Age" value={s.age_years === null ? "—" : String(s.age_years)} />
        <StatTile tone="pink" label="Sessions" value={String(data.sessions.length)} />
        <StatTile tone="orange" label="Skin tone" value={s.skin_tone ?? "—"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section id="sessions" className="card text-sm lg:col-span-2">
          <h2 className="h2 mb-1">Sessions</h2>
          {data.sessions.length === 0 ? <p className="text-muted">No sessions yet.</p> : data.sessions.map((x) => (
            <div key={x.id} className="list-row">
              <span className="module-icon size-11"><ModuleIcon module={x.module} className="size-6" /></span>
              <div className="min-w-0 flex-1">
                <Link className="link font-mono" href={`/sessions/${x.id}`}>{x.id}</Link>
                <p className="text-xs text-muted">{MODULE_BY_ID[x.module]?.name} · {x.timepoint} · day {x.days_from_surgery ?? "—"} · {formatDate(x.created_at)}</p>
              </div>
              <span className="value-pill">{x.image_count}</span>
            </div>
          ))}
        </section>
        <section id="consent" className="card space-y-2 text-sm">
          <h2 className="h2">Consent & history</h2>
          <div className="list-row">
            <IconTile icon={ShieldCheck} tone="blue" />
            <div className="flex-1">Photography <b>{s.consent_photography ? "Yes" : "No"}</b></div>
          </div>
          <div className="list-row">
            <IconTile icon={ShieldCheck} tone="pink" />
            <div className="flex-1">Research <b>{s.consent_research ? "Yes" : "No"}</b></div>
          </div>
          <div className="list-row">
            <IconTile icon={ShieldCheck} tone="coral" />
            <div className="flex-1">Publication <b>{s.consent_publication ? "Yes" : "No"}</b></div>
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
      <form onSubmit={create} id="new-session" className="card grid gap-3 sm:grid-cols-5">
        <h2 className="h2 sm:col-span-5">New session</h2>
        <label className="block"><span className="label">Module</span><select className="input" value={ns.module} onChange={(e) => setNs({ ...ns, module: e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}{m.status !== "active" ? ` (${m.status})` : ""}</option>)}</select></label>
        <label className="block"><span className="label">Timepoint</span><select className="input" value={ns.timepoint} onChange={(e) => setNs({ ...ns, timepoint: e.target.value })}>{TIMEPOINTS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="block"><span className="label">Days from surgery</span><input className="input" type="number" value={ns.days_from_surgery} onChange={(e) => setNs({ ...ns, days_from_surgery: e.target.value })} /></label>
        <label className="block"><span className="label">Procedure</span><input className="input" value={ns.procedure} onChange={(e) => setNs({ ...ns, procedure: e.target.value })} /></label>
        <label className="block"><span className="label">Indication</span><input className="input" value={ns.indication} onChange={(e) => setNs({ ...ns, indication: e.target.value })} /></label>
        <div className="sm:col-span-5"><button className="btn-primary">Start session</button> {err && <span className="ml-2 text-sm text-red-700">{err}</span>}</div>
      </form>
    </div>
  );
}
