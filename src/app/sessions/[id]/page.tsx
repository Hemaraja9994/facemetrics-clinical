"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, imageUrl } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { MeasurementResult, ModuleId, ViewId } from "@/lib/types";
import { formatValue } from "@/components/MeasurementTable";
import { PageHero } from "@/components/ui";
import { FileText } from "lucide-react";
import { ModuleIcon, ViewGlyph } from "@/components/graphics";
import { formatDate, formatDateTime } from "@/lib/dates";
import SessionRecords from "@/components/clinical/SessionRecords";
import SessionProms from "@/components/clinical/SessionProms";
import FaceCompass from "@/components/compass/FaceCompass";
import JourneyBar from "@/components/progress/JourneyBar";

interface Img { id: string; view: ViewId; captured_at: string; quality_passed: number; override_reason: string | null; source: string | null }
interface Finding { key: string; value: string | null; entered_by: string; created_at: string }
interface Data { session: { id: string; subject_id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; indication: string | null }; images: Img[]; findings: Finding[]; measurements: Record<string, MeasurementResult[]> }

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const load = () => api<Data>(`/api/sessions/${id}`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => {
    let alive = true;
    api<Data>(`/api/sessions/${id}`).then((x) => alive && setD(x)).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [id]);

  if (!d) return <p className={err ? "text-red-700" : "text-muted"}>{err || "Loading…"}</p>;
  const mod = MODULE_BY_ID[d.session.module];
  const latest: Record<string, Finding> = {};
  for (const f of d.findings) latest[f.key] = f; // ordered by time: last wins

  async function saveFinding(key: string, value: string) {
    await api(`/api/sessions/${id}/findings`, { method: "POST", json: { key, value } });
    load();
  }

  return (
    <div className="space-y-5">
      <PageHero
        icon={<ModuleIcon module={mod.id} className="size-7" />}
        title={<>{mod.name} · {d.session.timepoint}{d.session.days_from_surgery !== null ? ` (day ${d.session.days_from_surgery})` : ""}</>}
        subtitle={<>Session <span className="font-mono">{d.session.id}</span> · Subject <Link className="font-semibold underline" href={`/subjects/${d.session.subject_id}`}>{d.session.subject_id}</Link>{d.session.procedure ? ` · ${d.session.procedure}` : ""}</>}
        actions={<>
          <Link className="btn-on-dark" href={`/sessions/${id}/report`}><FileText className="size-4" aria-hidden />Report and sign-off</Link>
          <Link className="btn-ghost-dark" href={`/sessions/${id}/counselling`}>Counselling sheet</Link>
          <Link className="btn-ghost-dark" href={`/simulator?session=${id}`}>Simulator</Link>
          <Link className="btn-ghost-dark" href="/studio-3d">3D studio</Link>
          <Link className="btn-ghost-dark" href="/scanner">Surgical scanner</Link>
          <Link className="btn-ghost-dark" href={`/dynamic?session=${id}`}>Dynamic actions</Link>
          <a className="btn-ghost-dark" href={`/api/sessions/${id}/export`}>Export JSON</a>
        </>}
      />
      <JourneyBar subjectId={d.session.subject_id} sessionId={id} />
      <nav aria-label="On this page" className="chip-row">
        <a className="chip" href="#views">Views</a>
        <a className="chip" href="#findings">Findings</a>
        <a className="chip" href="#questionnaires">Questionnaires</a>
        <a className="chip" href="#investigations">Investigations</a>
        <a className="chip" href="#assessment">Assessment</a>
        <a className="chip" href="#recommendations">Recommendations</a>
        <a className="chip" href="#notes">Notes and records</a>
      </nav>
      {mod.status !== "active" && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">This module is in <b>{mod.status}</b> status: photographs and findings are recorded, but only some measurements are automated.</p>}

      <FaceCompass sessionId={id} views={mod.views} optional={mod.optionalViews} images={d.images} />

      <section id="views" className="card">
        <h2 className="h2">Standard views</h2>
        <p className="mb-3 text-xs text-muted">After Henderson et al. 2005: {mod.framing.format.toLowerCase()} framing at {mod.framing.ratio}. {mod.framing.crop}</p>
        <ViewGrid sessionId={id} views={mod.views} images={d.images} />
        {(mod.optionalViews?.length ?? 0) > 0 && <>
          <h3 className="mt-5 text-base font-semibold text-ink">Extra views, when indicated</h3>
          {mod.framing.note && <p className="mb-3 text-xs text-muted">{mod.framing.note}</p>}
          <ViewGrid sessionId={id} views={mod.optionalViews!} images={d.images} />
        </>}
        {[...new Set(d.images.map((i) => i.view))].some((v) => !mod.views.includes(v) && !(mod.optionalViews ?? []).includes(v)) && <>
          <h3 className="mt-5 text-base font-semibold text-ink">Other photos in this session</h3>
          <ViewGrid sessionId={id} views={[...new Set(d.images.map((i) => i.view))].filter((v) => !mod.views.includes(v) && !(mod.optionalViews ?? []).includes(v))} images={d.images} />
        </>}
      </section>

      <BilateralSummary images={d.images} measurements={d.measurements ?? {}} />

      <section id="findings" className="card">
        <h2 className="h2 mb-1">Surgeon-entered findings</h2>
        <p className="mb-3 text-xs text-muted">Each save is kept with name and time; earlier values remain in the history.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {mod.findings.map((f) => <FindingField key={`${f.key}:${latest[f.key]?.created_at ?? ""}`} def={f} current={latest[f.key]} onSave={(v) => saveFinding(f.key, v)} />)}
        </div>
        {mod.cautions.length > 0 && <ul className="mt-4 list-disc pl-5 text-xs text-muted">{mod.cautions.map((c) => <li key={c}>{c}</li>)}</ul>}
      </section>

      <SessionProms sessionId={id} module={mod.id} />

      <SessionRecords sessionId={id} module={mod.id} />
    </div>
  );
}

function FindingField({ def, current, onSave }: { def: { key: string; label: string; type: string; options?: string[] }; current?: Finding; onSave: (v: string) => Promise<void> }) {
  const [v, setV] = useState(current?.value ?? "");
  const fid = `finding-${def.key}`;
  return (
    <div>
      <label className="label" htmlFor={fid}>{def.label}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        {def.type === "select" ? <select id={fid} className="input min-w-0 flex-1" value={v} onChange={(e) => setV(e.target.value)}><option value="">—</option>{def.options!.map((o) => <option key={o}>{o}</option>)}</select>
          : def.type === "boolean" ? <select id={fid} className="input min-w-0 flex-1" value={v} onChange={(e) => setV(e.target.value)}><option value="">—</option><option>yes</option><option>no</option></select>
          : <input id={fid} className="input min-w-0 flex-1" value={v} onChange={(e) => setV(e.target.value)} />}
        <button type="button" className="btn-secondary shrink-0" disabled={v === (current?.value ?? "")} onClick={() => onSave(v)}>Save</button>
      </div>
      {current && <p className="mt-1 text-xs text-muted">by {current.entered_by}, {formatDateTime(current.created_at)}</p>}
    </div>
  );
}

/** Pairs right/left measurements across all views of the session (e.g. ear height from the two lateral photos). */
function BilateralSummary({ images, measurements }: { images: Img[]; measurements: Record<string, MeasurementResult[]> }) {
  const latest: Record<string, MeasurementResult> = {};
  for (const im of images) for (const r of measurements[im.id] ?? []) if (r.value !== null || r.normalised) latest[r.id] = r;
  const pairs = Object.keys(latest).filter((k) => k.endsWith("_R") && latest[k.slice(0, -2) + "_L"]).map((k) => [latest[k], latest[k.slice(0, -2) + "_L"]] as const);
  if (!pairs.length) return null;
  const num = (r: MeasurementResult) => (r.value !== null ? { v: r.value, basis: r.unit } : { v: r.normalised!.value, basis: `× ${r.normalised!.by}` });
  return (
    <section className="card overflow-x-auto">
      <h2 className="h2 mb-1">Right / left summary</h2>
      <p className="mb-2 text-xs text-muted">Latest saved values. A difference is shown only when both sides use the same unit basis; natural asymmetry exists.</p>
      <table className="data-table"><thead><tr><th>Measurement</th><th>Right</th><th>Left</th><th>R − L</th></tr></thead>
        <tbody>{pairs.map(([r, l]) => {
          const a = num(r), b = num(l);
          return (<tr key={r.id}><td>{r.name.replace(/ R( |$)/, " ")}</td><td className="font-mono"><span className="value-pill">{formatValue(r)}</span></td><td className="font-mono"><span className="value-pill">{formatValue(l)}</span></td>
            <td className="font-mono">{a.basis === b.basis ? (a.v - b.v).toFixed(3) : "different basis"}</td></tr>);
        })}</tbody></table>
    </section>
  );
}

function ViewGrid({ sessionId: id, views, images }: { sessionId: string; views: ViewId[]; images: Img[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {views.map((v) => {
            const imgs = images.filter((i) => i.view === v);
            const last = imgs[imgs.length - 1];
            return (
              <div key={v} className="view-tile">
                <div className="mb-1 flex items-center gap-2 font-semibold"><ViewGlyph view={v} className="size-6 text-brand" />{VIEW_LABELS[v]}</div>
                {last ? (
                  <Link href={`/images/${last.id}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl(last.id)} alt={VIEW_LABELS[v]} className="aspect-[4/3] w-full rounded-2xl bg-[#efeaf8] object-cover" />
                  </Link>
                ) : <div className="view-empty aspect-[4/3]"><ViewGlyph view={v} className="size-12 opacity-60" /><span>Not captured yet</span></div>}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Link href={`/sessions/${id}/capture/${v}`} className="link">{last ? "Retake" : "Capture"}</Link>
                  {last && (
                    <span className="flex flex-wrap gap-2 text-xs">
                      <Link className="link" href={`/studio-3d?image=${last.id}`}>3D</Link>
                      <Link className="link" href={`/scanner?image=${last.id}`}>Scan</Link>
                    </span>
                  )}
                  {last && (last.source === "import"
                    ? <span className="badge-import" title={`Taken ${formatDate(last.captured_at)}`}>Imported, retrospective</span>
                    : <span className={`value-pill ${last.quality_passed ? "conf-good" : "conf-mid"}`}>{last.source === "upload" ? "uploaded · " : ""}{last.quality_passed ? "quality passed" : "override"}</span>)}
                </div>
              </div>
            );
      })}
    </div>
  );
}
