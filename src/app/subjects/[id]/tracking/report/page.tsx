"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { api } from "@/lib/client/api";
import { useMe } from "@/lib/client/me";
import { useAppSettings } from "@/lib/client/settings";
import { CASE_HISTORY_FIELDS, describeFields, MONITORING_SCALES } from "@/lib/clinical";
import { formatDate, formatDateTime } from "@/lib/dates";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import { PROM_LIST, promBand } from "@/lib/proms";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { ModuleId } from "@/lib/types";
import TrendChart from "@/components/TrendChart";
import ReportBeforeAfter from "@/components/compare/ReportBeforeAfter";
import { useBreadcrumb } from "@/components/AppShell";
import { FactList, ReportFooter, ReportHeader, ReportSection } from "@/components/report/ReportParts";
import type { Rec } from "@/components/clinical/SessionRecords";

interface Point { session_id: string; timepoint: string; date: string; view: string; value: number; unit: string }
interface Series { id: string; name: string; unit: string; points: Point[] }
interface Tracking { measurements: Series[]; monitoring: Rec<Record<string, unknown>>[]; proms?: Record<string, { session_id: string; timepoint: string; date: string; score: number }[]> }
interface SubjectData { subject: { id: string; age_years: number | null; sex: string | null }; sessions: { id: string; module: string; timepoint: string; created_at: string }[] }
interface Clinical { case_history: Rec<Record<string, unknown>> | null }

const UNIT: Record<string, string> = { deg: "°", mm: " mm", ratio: "", "%": " %", px: " px" };
const fmt = (v: number, unit: string) => `${v.toFixed(unit === "ratio" ? 3 : 1)}${UNIT[unit] ?? ""}`;

/** Printable follow-up and tracking report for one subject. */
export default function TrackingReportPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const settings = useAppSettings();
  const [t, setT] = useState<Tracking | null>(null);
  const [s, setS] = useState<SubjectData | null>(null);
  const [c, setC] = useState<Clinical | null>(null);
  const [err, setErr] = useState("");
  const [now] = useState(() => new Date().toISOString());
  useEffect(() => {
    Promise.all([api<Tracking>(`/api/subjects/${id}/tracking`), api<SubjectData>(`/api/subjects/${id}`), api<Clinical>(`/api/clinical?subject=${id}`)])
      .then(([a, b, x]) => { setT(a); setS(b); setC(x); }).catch((e) => setErr(e.message));
  }, [id]);
  useBreadcrumb(useMemo(() => [{ label: "Subjects", href: "/subjects" }, { label: id, href: `/subjects/${id}` }, { label: "Tracking", href: `/subjects/${id}/tracking` }, { label: "Report" }], [id]));

  if (err) return <p role="alert" className="card text-red-700">{err}</p>;
  if (!t || !s || !c) return <p className="card text-muted">Preparing the report…</p>;

  const mon = [...t.monitoring].sort((a, b) => String(a.data.date).localeCompare(String(b.data.date)));
  const series = t.measurements.filter((x) => x.points.length >= 2);
  const modules = [...new Set(s.sessions.map((x) => MODULE_BY_ID[x.module as ModuleId]?.name ?? x.module))];

  return (
    <div className="space-y-4">
      <div className="report-toolbar no-print">
        <Link href={`/subjects/${id}/tracking`} className="btn-secondary"><ArrowLeft className="size-4" aria-hidden />Back to tracking</Link>
        <button type="button" className="btn-accent" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Save as PDF or print</button>
      </div>
      <article className="report-sheet" aria-label="Follow-up and tracking report">
        <ReportHeader title="Follow-up and tracking report" settings={settings ?? DEFAULT_SETTINGS}
          subtitle={<>Subject <b className="text-ink">{id}</b> · {s.sessions.length} {s.sessions.length === 1 ? "session" : "sessions"} · {modules.join(", ") || "no sessions yet"}</>} />

        <ReportSection title="Subject">
          <FactList items={[
            { label: "Age", value: s.subject.age_years !== null ? `${s.subject.age_years} years` : "—" },
            { label: "Sex", value: s.subject.sex ?? "—" },
            ...describeFields(CASE_HISTORY_FIELDS, c.case_history?.data ?? {}).slice(0, 8),
          ]} />
        </ReportSection>

        <ReportSection title="Follow-up reviews">
          {mon.length === 0 ? <p className="text-sm text-muted">No follow-up reviews recorded.</p> : (
            <>
              <div className="overflow-x-auto">
                <table className="report-table">
                  <thead><tr><th>Date</th>{MONITORING_SCALES.map((f) => <th key={f.key} className="num">{f.label} (0–{f.max})</th>)}<th>Complications</th></tr></thead>
                  <tbody>
                    {mon.map((m) => (
                      <tr key={m.id}>
                        <td>{formatDate(m.data.date as string)}</td>
                        {MONITORING_SCALES.map((f) => <td key={f.key} className="num">{typeof m.data[f.key] === "number" ? String(m.data[f.key]) : "—"}</td>)}
                        <td>{Array.isArray(m.data.complications) && m.data.complications.length ? (m.data.complications as string[]).join(", ") : "None"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {mon.length >= 2 && (
                <div className="mt-3 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                  {MONITORING_SCALES.map((f) => {
                    const pts = mon.filter((m) => typeof m.data[f.key] === "number").map((m) => ({ label: formatDate(m.data.date as string).replace(/ \d{4}$/, ""), detail: formatDate(m.data.date as string), value: m.data[f.key] as number }));
                    return <TrendChart key={f.key} title={f.label} points={pts} min={f.min} max={f.max} height={150} format={(v) => String(Math.round(v))} />;
                  })}
                </div>
              )}
            </>
          )}
        </ReportSection>

        <ReportSection title="Before and after photographs">
          <ReportBeforeAfter subjectId={id} sessions={s.sessions} />
          <p className="mt-2 text-[11px] text-muted">First and latest photograph of each view. The later photograph is scaled and rotated to line up with the first on landmarks that surgery should not move. Dashed lines are reference lines, not measurements.</p>
        </ReportSection>

        {PROM_LIST.some((p) => t.proms?.[p.id]?.length) && (
          <ReportSection title="Patient questionnaires">
            <div className="overflow-x-auto">
              <table className="report-table">
                <thead><tr><th>Questionnaire</th><th>Timepoint</th><th>Date</th><th className="num">Score (0–100)</th><th>Interpretation</th></tr></thead>
                <tbody>
                  {PROM_LIST.flatMap((p) => (t.proms?.[p.id] ?? []).map((x) => (
                    <tr key={`${p.id}-${x.session_id}`}><td>{p.short}</td><td>{x.timepoint}</td><td>{formatDate(x.date)}</td><td className="num">{x.score}</td><td>{promBand(p.id, x.score).label}</td></tr>
                  )))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
              {PROM_LIST.filter((p) => (t.proms?.[p.id]?.length ?? 0) >= 2).map((p) => (
                <TrendChart key={p.id} title={`${p.short} (${p.higherIsBetter ? "higher is better" : "lower is better"})`} min={0} max={100} height={150}
                  points={t.proms![p.id].map((x) => ({ label: x.timepoint, detail: formatDate(x.date), value: x.score }))} format={(v) => String(Math.round(v))} />
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">NOSE: higher means worse nasal blockage (Stewart et al. 2004). ROE: higher means more satisfied (Alsarraf et al. 2001).</p>
          </ReportSection>
        )}

        <ReportSection title="Measurements across sessions">
          {series.length === 0 ? <p className="text-sm text-muted">Measurements appear here once at least two sessions have measured photographs.</p> : (
            <div className="overflow-x-auto">
              <table className="report-table">
                <thead><tr><th>Measurement</th><th>First</th><th>Latest</th><th className="num">Change</th><th className="num">Sessions</th></tr></thead>
                <tbody>
                  {series.slice(0, 40).map((x) => {
                    const a = x.points[0], b = x.points[x.points.length - 1];
                    const diff = b.value - a.value;
                    return (
                      <tr key={`${x.id}|${x.unit}`}>
                        <td>{x.name}</td>
                        <td>{fmt(a.value, x.unit)} <span className="text-muted">({a.timepoint}, {formatDate(a.date)})</span></td>
                        <td>{fmt(b.value, x.unit)} <span className="text-muted">({b.timepoint}, {formatDate(b.date)})</span></td>
                        <td className="num">{diff >= 0 ? "+" : "−"}{fmt(Math.abs(diff), x.unit)}</td>
                        <td className="num">{x.points.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-muted">Change is latest minus first. Photographic measurements depend on standardised positioning; small changes may be within measurement error.</p>
            </div>
          )}
        </ReportSection>

        <ReportFooter generated={`Printed ${formatDateTime(now)}${me ? ` by ${me.displayName || me.email}` : ""}`} />
      </article>
    </div>
  );
}
