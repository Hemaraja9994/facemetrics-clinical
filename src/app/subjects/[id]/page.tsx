"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { MODULES, MODULE_BY_ID } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";

interface Subject { id: string; age_years: number | null; sex: string; ancestry_region: string | null; family_origin_region: string | null; skin_tone: string | null; previous_surgery: string | null; trauma: string | null; medical_history: string | null; consent_photography: number; consent_research: number; consent_publication: number; consent_at: string | null; retention_until: string | null }
interface Session { id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; created_at: string; image_count: number }

const TIMEPOINTS = ["pre", "pod1", "pod3", "pod7", "pod14", "m1", "m3", "m6", "m12"];

export default function SubjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<{ subject: Subject; sessions: Session[] } | null>(null);
  const [err, setErr] = useState("");
  const [ns, setNs] = useState({ module: "rhinoplasty", timepoint: "pre", days_from_surgery: "", procedure: "", indication: "" });
  useEffect(() => { api<{ subject: Subject; sessions: Session[] }>(`/api/subjects/${id}`).then(setData).catch((e) => setErr(e.message)); }, [id]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { subject_id: id, ...ns, days_from_surgery: ns.days_from_surgery === "" ? undefined : Number(ns.days_from_surgery) } });
      router.push(`/sessions/${r.id}`);
    } catch (e) { setErr((e as Error).message); }
  }

  if (err && !data) return <p className="text-red-700">{err}</p>;
  if (!data) return <p className="text-slate-500">Loading…</p>;
  const s = data.subject;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="h1 font-mono">{s.id}</h1><p className="text-sm text-slate-600">{s.age_years ?? "?"} y · {s.sex} · {s.ancestry_region ?? "background not given"} · skin tone {s.skin_tone ?? "—"}</p></div>
        <Link href={`/subjects/${id}/compare`} className="btn-secondary">Compare timepoints</Link>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="card text-sm md:col-span-2">
          <h2 className="h2 mb-2">Sessions</h2>
          {data.sessions.length === 0 ? <p className="text-slate-500">No sessions yet.</p> : (
            <table className="w-full"><thead className="text-left text-xs uppercase text-slate-500"><tr><th>Session</th><th>Module</th><th>Timepoint</th><th>Day</th><th>Photos</th><th>Date</th></tr></thead>
              <tbody>{data.sessions.map((x) => (
                <tr key={x.id} className="border-t border-slate-100"><td className="py-2"><Link className="text-teal-800 underline" href={`/sessions/${x.id}`}>{x.id}</Link></td>
                  <td>{MODULE_BY_ID[x.module]?.name}</td><td>{x.timepoint}</td><td>{x.days_from_surgery ?? "—"}</td><td>{x.image_count}</td><td>{x.created_at.slice(0, 10)}</td></tr>))}
              </tbody></table>
          )}
        </section>
        <section className="card space-y-1 text-sm">
          <h2 className="h2 mb-2">Consent & history</h2>
          <p>Photography: <b>{s.consent_photography ? "Yes" : "No"}</b> · Research: <b>{s.consent_research ? "Yes" : "No"}</b> · Publication: <b>{s.consent_publication ? "Yes" : "No"}</b></p>
          <p className="text-slate-500">Recorded {s.consent_at?.slice(0, 10) ?? "—"} · retain until {s.retention_until ?? "—"}</p>
          <p><span className="label">Previous surgery</span>{s.previous_surgery || "—"}</p>
          <p><span className="label">Trauma</span>{s.trauma || "—"}</p>
          <p><span className="label">Medical history</span>{s.medical_history || "—"}</p>
        </section>
      </div>
      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-5">
        <h2 className="h2 sm:col-span-5">New session</h2>
        <div><label className="label">Module</label><select className="input" value={ns.module} onChange={(e) => setNs({ ...ns, module: e.target.value })}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}{m.status !== "active" ? ` (${m.status})` : ""}</option>)}</select></div>
        <div><label className="label">Timepoint</label><select className="input" value={ns.timepoint} onChange={(e) => setNs({ ...ns, timepoint: e.target.value })}>{TIMEPOINTS.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="label">Days from surgery</label><input className="input" type="number" value={ns.days_from_surgery} onChange={(e) => setNs({ ...ns, days_from_surgery: e.target.value })} /></div>
        <div><label className="label">Procedure</label><input className="input" value={ns.procedure} onChange={(e) => setNs({ ...ns, procedure: e.target.value })} /></div>
        <div><label className="label">Indication</label><input className="input" value={ns.indication} onChange={(e) => setNs({ ...ns, indication: e.target.value })} /></div>
        <div className="sm:col-span-5"><button className="btn-primary">Start session</button> {err && <span className="ml-2 text-sm text-red-700">{err}</span>}</div>
      </form>
    </div>
  );
}
