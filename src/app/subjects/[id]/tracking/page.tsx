"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileDown, LineChart } from "lucide-react";
import { api } from "@/lib/client/api";
import { MONITORING_SCALES } from "@/lib/clinical";
import { PROM_LIST, promBand } from "@/lib/proms";
import { formatDate } from "@/lib/dates";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { ViewId } from "@/lib/types";
import { PageHero } from "@/components/ui";
import { useBreadcrumb } from "@/components/AppShell";
import TrendChart from "@/components/TrendChart";
import { MonitoringCard } from "@/components/clinical/SubjectRecords";
import type { Rec } from "@/components/clinical/SessionRecords";

interface Point { session_id: string; timepoint: string; days_from_surgery: number | null; date: string; module: string; view: string; value: number; unit: string }
interface Series { id: string; name: string; unit: string; points: Point[] }
interface PromPoint { session_id: string; timepoint: string; date: string; score: number }
interface Data { measurements: Series[]; monitoring: Rec<Record<string, unknown>>[]; proms?: Record<string, PromPoint[]> }

const UNIT: Record<string, string> = { deg: "°", mm: "mm", ratio: "", "%": "%", px: "px" };

export default function TrackingPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState("");
  const load = useCallback(() => api<Data>(`/api/subjects/${id}/tracking`).then(setD).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useBreadcrumb(useMemo(() => [{ label: "Subjects", href: "/subjects" }, { label: id, href: `/subjects/${id}` }, { label: "Tracking" }], [id]));

  const trended = (d?.measurements ?? []).filter((s) => s.points.length >= 1);
  const chosen = trended.find((s) => `${s.id}|${s.unit}` === pick) ?? trended[0];
  const mon = [...(d?.monitoring ?? [])].sort((a, b) => String(a.data.date).localeCompare(String(b.data.date)));

  return (
    <div className="space-y-5">
      <PageHero
        icon={<LineChart className="size-7" />}
        title="Monitoring and tracking"
        subtitle={<>Subject <span className="font-mono font-semibold">{id}</span> · follow-up scores and measurements over time</>}
        actions={<>
          <Link className="btn-ghost-dark" href={`/subjects/${id}`}><ArrowLeft className="size-4" aria-hidden />Subject</Link>
          <a className="btn-on-dark" href={`/subjects/${id}/tracking/report`}><FileDown className="size-4" aria-hidden />PDF report</a>
        </>}
      />
      {err && <p className="text-sm text-red-700">{err}</p>}
      {!d ? !err && <p className="text-muted">Loading…</p> : (
        <>
          <section className="card space-y-3" aria-labelledby="scores-title">
            <h2 id="scores-title" className="h2">Follow-up scores</h2>
            {mon.length === 0 ? <p className="text-sm text-muted">Add a follow-up review below to start the charts.</p> : (
              <div className="grid gap-5 md:grid-cols-2">
                {MONITORING_SCALES.map((s) => {
                  const pts = mon.filter((m) => typeof m.data[s.key] === "number").map((m) => ({ label: formatDate(m.data.date as string).replace(/ \d{4}$/, ""), detail: formatDate(m.data.date as string), value: m.data[s.key] as number }));
                  return <TrendChart key={s.key} title={`${s.label} (${s.min}–${s.max})`} points={pts} min={s.min} max={s.max} format={(v) => String(Math.round(v))} />;
                })}
              </div>
            )}
          </section>

          {PROM_LIST.some((p) => d.proms?.[p.id]?.length) && (
            <section className="card space-y-3" aria-labelledby="proms-title">
              <h2 id="proms-title" className="h2">Patient questionnaires</h2>
              <div className="grid gap-5 md:grid-cols-2">
                {PROM_LIST.filter((p) => d.proms?.[p.id]?.length).map((p) => {
                  const pts = d.proms![p.id];
                  const last = pts[pts.length - 1];
                  return (
                    <div key={p.id}>
                      <TrendChart title={`${p.short} (0–100, ${p.higherIsBetter ? "higher is better" : "lower is better"})`} min={0} max={100}
                        points={pts.map((x) => ({ label: x.timepoint, detail: formatDate(x.date), value: x.score }))} format={(v) => String(Math.round(v))} />
                      <p className="mt-1 text-xs text-muted">Latest {last.score} ({promBand(p.id, last.score).label}) at {last.timepoint}{pts.length > 1 ? `; first ${pts[0].score} at ${pts[0].timepoint}` : ""}.</p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {PROM_LIST.some((p) => d.proms?.[p.id]?.length) && trended.length > 0 && (
            <section className="card space-y-3">
              <h2 className="h2">Questionnaire scores beside measurements</h2>
              <p className="text-xs text-muted">Each chart uses the same session order so a score change can be read next to a measurement change. This is descriptive, not a prediction.</p>
              <div className="grid gap-5 md:grid-cols-2">
                {PROM_LIST.filter((p) => d.proms?.[p.id]?.length).map((p) => (
                  <TrendChart key={`combo-${p.id}`} title={`${p.short} score`} min={0} max={100}
                    points={d.proms![p.id].map((x) => ({ label: x.timepoint, detail: formatDate(x.date), value: x.score }))} format={(v) => String(Math.round(v))} />
                ))}
                {trended.slice(0, 2).map((s) => (
                  <TrendChart key={`m-${s.id}`} title={s.name} unit={UNIT[s.unit] ?? s.unit}
                    points={s.points.map((p) => ({ label: p.timepoint, detail: formatDate(p.date), value: p.value }))} />
                ))}
              </div>
            </section>
          )}

          <section className="card space-y-3" aria-labelledby="meas-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="meas-title" className="h2">Measurements across sessions</h2>
              {trended.length > 0 && (
                <label className="block w-full min-w-0 sm:min-w-[240px] sm:w-auto">
                  <span className="label">Measurement</span>
                  <select className="input" value={chosen ? `${chosen.id}|${chosen.unit}` : ""} onChange={(e) => setPick(e.target.value)}>
                    {trended.map((s) => <option key={`${s.id}|${s.unit}`} value={`${s.id}|${s.unit}`}>{s.name} ({s.points.length} {s.points.length === 1 ? "session" : "sessions"})</option>)}
                  </select>
                </label>
              )}
            </div>
            {!chosen ? <p className="text-sm text-muted">No measured photographs yet.</p> : (
              <>
                <TrendChart title={chosen.name} unit={UNIT[chosen.unit] ?? chosen.unit}
                  points={chosen.points.map((p) => ({ label: p.timepoint, detail: `${formatDate(p.date)} · ${VIEW_LABELS[p.view as ViewId] ?? p.view}`, value: p.value }))} />
                <div className="overflow-x-auto">
                  <table className="data-table data-table-compact">
                    <thead><tr><th>Timepoint</th><th>Day</th><th>Date</th><th>View</th><th>Value</th></tr></thead>
                    <tbody>{chosen.points.map((p) => (
                      <tr key={p.session_id}><td><Link className="link" href={`/sessions/${p.session_id}`}>{p.timepoint}</Link></td><td>{p.days_from_surgery ?? "—"}</td><td>{formatDate(p.date)}</td><td>{VIEW_LABELS[p.view as ViewId] ?? p.view}</td><td className="font-mono">{Math.round(p.value * 100) / 100} {UNIT[p.unit] ?? p.unit}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <MonitoringCard subjectId={id} entries={d.monitoring} onSaved={load} compact />
        </>
      )}
    </div>
  );
}
