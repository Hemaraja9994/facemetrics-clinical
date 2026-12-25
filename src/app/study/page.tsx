"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ClipboardCheck, FlaskConical, Target, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import { buildMatrix, retention, STUDY_LADDER, todayIST, type CellState, type StudySessionRow } from "@/lib/progress/study";
import { timepointLabel, timepointShort } from "@/lib/progress/journey";
import { formatDate } from "@/lib/dates";
import type { ModuleId, ViewId } from "@/lib/types";
import { PageHero, StatTile } from "@/components/ui";
import ProgressRing from "@/components/progress/ProgressRing";

interface Study {
  target: number; mode: string; subjects: number; research_consent: number;
  months: { month: string; n: number }[]; sessions: StudySessionRow[];
  modules: { module: string; subjects: number; sessions: number }[];
  reliability: { id: string; name: string; module: string; view: string; closed_at: string | null; items: number; raters: number; ratings: number }[];
}

const CELL: Record<CellState, { label: string; cls: string }> = {
  none: { label: "Not seen", cls: "is-none" },
  started: { label: "Session opened", cls: "is-started" },
  captured: { label: "Photographed", cls: "is-captured" },
  signed: { label: "Report signed", cls: "is-signed" },
};

const today = todayIST;
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Study cockpit: enrolment against target, follow-up completion, visits due, modules and reliability at a glance. */
export default function StudyPage() {
  const [d, setD] = useState<Study | null>(null);
  const [role, setRole] = useState("");
  const [err, setErr] = useState("");
  const load = () => api<Study>("/api/study").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); api<{ role: string }>("/api/me").then((m) => setRole(m.role)).catch(() => {}); }, []);
  const matrix = useMemo(() => (d ? buildMatrix(d.sessions) : []), [d]);
  if (!d) return <p className={err ? "text-red-700" : "text-muted"}>{err || "Loading…"}</p>;

  const ret = retention(matrix);
  const t = today();
  const due = matrix.filter((m) => m.next).sort((a, b) => a.next!.due.localeCompare(b.next!.due));
  const overdue = due.filter((m) => m.next!.due < t);
  const soon = due.filter((m) => m.next!.due >= t && m.next!.due <= new Date(Date.parse(t) + 14 * 864e5).toISOString().slice(0, 10));
  const complete12 = matrix.filter((m) => m.cells.m12.state !== "none").length;

  return (
    <div className="space-y-5">
      <PageHero icon={<FlaskConical className="size-7" aria-hidden />} title="Study cockpit"
        subtitle={d.mode === "research" ? "Clinical validation study: enrolment, follow-up and reliability at a glance" : "Enrolment, follow-up and reliability at a glance"}
        actions={<a className="btn-on-dark" href="/api/study/export">Study-wide de-identified CSV</a>} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <EnrolmentCard d={d} isAdmin={role === "admin"} onSaved={load} />
        <section className="card" aria-labelledby="enrol-trend-h">
          <h2 id="enrol-trend-h" className="h2">Enrolment over time</h2>
          <p className="mb-2 text-xs text-muted">Subjects registered in total, month by month.</p>
          <EnrolChart months={d.months} target={d.target} />
        </section>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <StatTile tone="violet" icon={Users} label="Subjects" value={String(d.subjects)} />
        <StatTile tone="orange" icon={CalendarClock} label={overdue.length ? `Visits due · ${overdue.length} overdue` : "Visits due in 14 days"} value={String(overdue.length + soon.length)} />
        <StatTile tone="blue" icon={Target} label="Reached 12 months" value={String(complete12)} />
        <StatTile tone="pink" icon={ClipboardCheck} label="Reliability studies" value={String(d.reliability.length)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card" aria-labelledby="ret-h">
          <h2 id="ret-h" className="h2">Follow-up retention</h2>
          <p className="mb-3 text-xs text-muted">Of subjects seen before surgery, how many were also seen at each visit.</p>
          {ret[0]?.of ? (
            <ul className="space-y-2.5">
              {ret.map((r) => (
                <li key={r.tp} className="grid grid-cols-[minmax(0,72px)_minmax(0,1fr)_auto] items-center gap-2 text-sm sm:grid-cols-[84px_minmax(0,1fr)_74px] sm:gap-3">
                  <span className="font-semibold text-ink">{timepointLabel(r.tp)}</span>
                  <span className="bar-track" role="img" aria-label={`${r.n} of ${r.of}`}><span className="bar-fill" style={{ width: `${(r.n / r.of) * 100}%` }} /></span>
                  <span className="text-right text-xs text-muted"><b className="text-ink">{Math.round((r.n / r.of) * 100)}%</b> · {r.n}/{r.of}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No pre-operative visits yet.</p>}
        </section>

        <section className="card" aria-labelledby="due-h">
          <h2 id="due-h" className="h2">Visits due</h2>
          <p className="mb-2 text-xs text-muted">Next visit on the ladder, dated from the surgery date worked out from days after surgery.</p>
          {overdue.length + soon.length === 0 ? <p className="text-sm text-muted">No visits overdue or due in the next 14 days.</p> : (
            <ul>
              {[...overdue, ...soon].slice(0, 8).map((m) => (
                <li key={m.subject_id}>
                  <Link href={`/subjects/${m.subject_id}?tp=${m.next!.tp}#new-session`} className="attn-row">
                    <span className="min-w-0 flex-1"><span className="block font-mono text-sm font-semibold text-ink">{m.subject_id}</span><span className="block text-xs text-muted">{timepointLabel(m.next!.tp)} visit · surgery {formatDate(m.surgery)}</span></span>
                    <span className={`attn-tag ${m.next!.due < t ? "is-urgent" : ""}`}>{m.next!.due < t ? `Overdue · ${formatDate(m.next!.due)}` : formatDate(m.next!.due)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {matrix.some((m) => !m.surgery) && <p className="mt-2 text-[11px] text-muted">Subjects with no post-operative session that records days after surgery have no due date yet.</p>}
        </section>
      </div>

      <section className="card" aria-labelledby="matrix-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="matrix-h" className="h2">Follow-up matrix</h2>
          <MatrixLegend />
        </div>
        <p className="mb-3 mt-1 text-xs text-muted">One row per subject, newest first. Tap a square to open that visit.</p>
        {matrix.length === 0 ? <p className="text-sm text-muted">No subjects yet. <Link href="/subjects/new" className="link">Register the first subject</Link>.</p> : (
          <div className="matrix-scroll">
            <table className="matrix">
              <thead><tr><th scope="col">Subject</th>{STUDY_LADDER.map((l) => <th key={l.tp} scope="col"><span className="hidden sm:inline">{timepointLabel(l.tp)}</span><span className="sm:hidden">{timepointShort(l.tp)}</span></th>)}<th scope="col">Next</th></tr></thead>
              <tbody>
                {[...matrix].reverse().slice(0, 60).map((m) => (
                  <tr key={m.subject_id}>
                    <th scope="row"><Link href={`/subjects/${m.subject_id}`} className="font-mono text-xs font-semibold text-ink hover:text-brand">{m.subject_id}</Link></th>
                    {STUDY_LADDER.map((l) => {
                      const c = m.cells[l.tp];
                      const title = `${m.subject_id} · ${timepointLabel(l.tp)}: ${CELL[c.state].label}`;
                      return (
                        <td key={l.tp}>
                          {c.session_id
                            ? <Link href={`/sessions/${c.session_id}`} className={`matrix-cell ${CELL[c.state].cls}`} title={title} aria-label={title}>{c.state === "signed" ? "✓" : ""}</Link>
                            : <span className={`matrix-cell ${CELL[c.state].cls}`} title={title} aria-label={title} />}
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap text-xs">{m.next ? <span className={m.next.due < t ? "font-semibold text-accent-deep" : "text-muted"}>{timepointShort(m.next.tp)} · {formatDate(m.next.due)}</span> : <span className="text-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card" aria-labelledby="mods2-h">
          <h2 id="mods2-h" className="h2 mb-3">Subjects by procedure</h2>
          {d.modules.length === 0 ? <p className="text-sm text-muted">No sessions yet.</p> : (
            <ul className="space-y-2.5">
              {d.modules.map((m) => {
                const max = Math.max(1, ...d.modules.map((x) => x.subjects));
                return (
                  <li key={m.module} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm sm:grid-cols-[minmax(0,140px)_minmax(0,1fr)_88px] sm:gap-3">
                    <span className="truncate font-semibold text-ink sm:hidden">{MODULE_BY_ID[m.module as ModuleId]?.name ?? m.module}</span>
                    <span className="text-right text-xs text-muted sm:hidden"><b className="text-ink">{m.subjects}</b> · {m.sessions} sess.</span>
                    <span className="bar-track col-span-2 sm:hidden"><span className="bar-fill" style={{ width: `${(m.subjects / max) * 100}%` }} /></span>
                    <span className="hidden truncate font-semibold text-ink sm:block">{MODULE_BY_ID[m.module as ModuleId]?.name ?? m.module}</span>
                    <span className="bar-track hidden sm:block"><span className="bar-fill" style={{ width: `${(m.subjects / max) * 100}%` }} /></span>
                    <span className="hidden text-right text-xs text-muted sm:block"><b className="text-ink">{m.subjects}</b> · {m.sessions} sess.</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="rel-h">
          <div className="mb-3 flex items-baseline justify-between gap-2"><h2 id="rel-h" className="h2">Reliability studies</h2><Link href="/reliability" className="link text-sm">All studies</Link></div>
          {d.reliability.length === 0 ? <p className="text-sm text-muted">No reliability study yet. <Link href="/reliability" className="link">Set one up</Link> to measure agreement between raters.</p> : (
            <ul className="space-y-1">
              {d.reliability.map((r) => {
                const expected = r.items * Math.max(2, r.raters) * 2;
                const pct = expected ? Math.min(1, r.ratings / expected) : 0;
                return (
                  <li key={r.id}>
                    <Link href={`/reliability/${r.id}`} className="attn-row">
                      <ProgressRing value={pct} size={40} stroke={4} label={`${Math.round(pct * 100)}% of ratings done`} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{r.name}</span>
                        <span className="block truncate text-xs text-muted">{MODULE_BY_ID[r.module as ModuleId]?.name ?? r.module} · {VIEW_LABELS[r.view as ViewId] ?? r.view} · {r.items} photos · {r.raters} {r.raters === 1 ? "rater" : "raters"}</span></span>
                      {r.closed_at && <span className="attn-tag">Closed</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted">Ring: ratings entered against two rounds for at least two raters. Open a study for ICC and Bland–Altman.</p>
        </section>
      </div>
    </div>
  );
}

function EnrolmentCard({ d, isAdmin, onSaved }: { d: Study; isAdmin: boolean; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(d.target || ""));
  const [msg, setMsg] = useState("");
  const pct = d.target ? d.subjects / d.target : 0;
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const n = Number(val);
    if (!Number.isInteger(n) || n < 0) { setMsg("Enter a whole number."); return; }
    try { await api("/api/settings", { method: "PUT", json: { study_target_n: n } }); setEditing(false); onSaved(); } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <section className="card flex flex-col items-center gap-4 sm:flex-row sm:items-center" aria-labelledby="enrol-h">
      <ProgressRing value={d.target ? pct : 0} size={132} stroke={12} label={d.target ? `${d.subjects} of ${d.target} subjects enrolled` : `${d.subjects} subjects enrolled`} done={d.target > 0 && d.subjects >= d.target} />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <h2 id="enrol-h" className="h2">Enrolment</h2>
        <p className="mt-1 text-3xl font-bold text-ink">{d.subjects}{d.target ? <span className="text-lg font-semibold text-muted"> / {d.target}</span> : null}</p>
        <p className="text-sm text-muted">{d.target ? `${Math.max(0, d.target - d.subjects)} still to enrol` : "No target set yet"} · {d.research_consent} with research consent</p>
        {isAdmin && (editing ? (
          <form onSubmit={save} className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <label className="sr-only" htmlFor="target-n">Planned number of subjects</label>
            <input id="target-n" className="input !w-28" type="number" min={0} value={val} onChange={(e) => setVal(e.target.value)} />
            <button className="btn-primary !py-1.5">Save</button>
            <button type="button" className="btn-secondary !py-1.5" onClick={() => setEditing(false)}>Cancel</button>
            {msg && <span className="text-xs text-red-700">{msg}</span>}
          </form>
        ) : <button type="button" className="link mt-2 text-sm" onClick={() => setEditing(true)}>{d.target ? "Change target" : "Set the planned sample size"}</button>)}
      </div>
    </section>
  );
}

function EnrolChart({ months, target }: { months: { month: string; n: number }[]; target: number }) {
  if (!months.length) return <p className="text-sm text-muted">No subjects yet.</p>;
  const all: { month: string; total: number; n: number }[] = [];
  for (const m of months) all.push({ month: m.month, total: (all.length ? all[all.length - 1].total : 0) + m.n, n: m.n });
  const pts = all.slice(-12);
  const max = Math.max(target, ...pts.map((p) => p.total), 1);
  const W = 100, H = 46, gap = 1.2, bw = (W - gap * (pts.length - 1)) / pts.length;
  const ty = H - (target / max) * H;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 7}`} className="w-full" role="img" aria-label={`Total subjects by month, ${pts[pts.length - 1].total} by ${monthLabel(pts[pts.length - 1].month)}`}>
        <line x1={0} y1={H} x2={W} y2={H} stroke="#ebe7f4" strokeWidth={0.3} />
        {target > 0 && <><line x1={0} y1={ty} x2={W} y2={ty} stroke="#c2410c" strokeWidth={0.35} strokeDasharray="1.2 1" /><text x={W} y={Math.max(3, ty - 1)} textAnchor="end" fontSize={2.6} fill="#c2410c">Target {target}</text></>}
        {pts.map((p, i) => {
          const h = Math.max(0.6, (p.total / max) * H);
          const x = i * (bw + gap);
          return (
            <g key={p.month}>
              <title>{`${monthLabel(p.month)}: ${p.total} in total (${p.n} new)`}</title>
              <rect x={x} y={H - h} width={bw} height={h} rx={Math.min(1, bw / 3)} fill="#5b30d9" />
              {(i === pts.length - 1 || pts.length <= 6) && <text x={x + bw / 2} y={H - h - 1} textAnchor="middle" fontSize={2.6} fill="#1b1530" fontWeight={600}>{p.total}</text>}
              {(pts.length <= 6 || i % 2 === pts.length % 2 || i === pts.length - 1) && <text x={x + bw / 2} y={H + 4.5} textAnchor="middle" fontSize={2.4} fill="#5a5470">{monthLabel(p.month)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function MatrixLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted" aria-label="Key">
      {(Object.keys(CELL) as CellState[]).map((k) => <li key={k} className="inline-flex items-center gap-1.5"><span className={`matrix-cell is-key ${CELL[k].cls}`} aria-hidden>{k === "signed" ? "✓" : ""}</span>{CELL[k].label}</li>)}
    </ul>
  );
}
