"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, imageUrl } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { MeasurementResult, ModuleId, ViewId } from "@/lib/types";
import { formatValue } from "@/components/MeasurementTable";
import ExportSheet from "@/components/ExportSheet";

interface Img { id: string; view: ViewId; captured_at: string; quality_passed: number; override_reason: string | null }
interface Finding { key: string; value: string | null; entered_by: string; created_at: string }
interface Data { session: { id: string; subject_id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; indication: string | null }; images: Img[]; findings: Finding[]; measurements: Record<string, MeasurementResult[]> }

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [exporting, setExporting] = useState(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).get("export") === "1") queueMicrotask(() => setExporting(true)); }, []);
  const load = () => api<Data>(`/api/sessions/${id}`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => {
    let alive = true;
    api<Data>(`/api/sessions/${id}`).then((x) => alive && setD(x)).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [id]);

  if (!d) return <p className={err ? "text-red-700" : "text-slate-500"}>{err || "Loading…"}</p>;
  const mod = MODULE_BY_ID[d.session.module];
  const latest: Record<string, Finding> = {};
  for (const f of d.findings) latest[f.key] = f; // ordered by time: last wins

  async function saveFinding(key: string, value: string) {
    await api(`/api/sessions/${id}/findings`, { method: "POST", json: { key, value } });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">{mod.name} · {d.session.timepoint}{d.session.days_from_surgery !== null ? ` (day ${d.session.days_from_surgery})` : ""}</h1>
          <p className="text-sm text-slate-600">Session <span className="font-mono">{d.session.id}</span> · Subject <Link className="underline" href={`/subjects/${d.session.subject_id}`}>{d.session.subject_id}</Link>{d.session.procedure ? ` · ${d.session.procedure}` : ""}</p>
        </div>
        <div className="flex gap-2">
          <Link className="btn-secondary" href={`/subjects/${d.session.subject_id}/compare`}>Compare</Link>
          <button className="btn-secondary" onClick={() => setExporting(true)}>Export</button>
        </div>
      </div>
      <ViewChecklist views={mod.views} images={d.images} complete={latest["session_complete"]?.value === "yes"} onComplete={() => saveFinding("session_complete", "yes")} />
      {exporting && <ExportSheet onClose={() => setExporting(false)} items={[
        { label: "JSON bundle", hint: "landmarks, measurements, metadata, model and protocol versions", href: `/api/sessions/${id}/export` },
        { label: "Measurement CSV", hint: "latest saved values for every view", run: () => exportCsv(d) },
        { label: "Print-ready summary", hint: "black on white, for the clinical file", href: `/sessions/${id}/print` },
        { label: "Annotated PNG", hint: "open a view, then Export on that photo", href: d.images.length ? `/images/${d.images[d.images.length - 1].id}?export=1` : undefined, run: () => setErr("Capture a view first.") },
      ]} />}
      {mod.status !== "active" && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">This module is in <b>{mod.status}</b> status: photographs and findings are recorded, but only some measurements are automated.</p>}

      <section className="card">
        <h2 className="h2 mb-3">Standard views</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {mod.views.map((v) => {
            const imgs = d.images.filter((i) => i.view === v);
            const last = imgs[imgs.length - 1];
            return (
              <div key={v} className="glass p-2 text-sm">
                <div className="mb-1 font-medium">{VIEW_LABELS[v]}</div>
                {last ? (
                  <Link href={`/images/${last.id}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl(last.id)} alt={VIEW_LABELS[v]} className="aspect-[4/3] w-full rounded-xl bg-[var(--ink-2)] object-cover" />
                  </Link>
                ) : <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-[var(--ink-2)] text-xs text-slate-400">not captured</div>}
                <div className="mt-2 flex items-center justify-between">
                  <Link href={`/sessions/${id}/capture/${v}`} className="text-teal-800 underline">{last ? "Retake" : "Capture"}</Link>
                  {last && <span className={`text-xs ${last.quality_passed ? "text-emerald-700" : "text-amber-700"}`}>{last.quality_passed ? "quality passed" : "override"}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <BilateralSummary images={d.images} measurements={d.measurements ?? {}} />

      <section className="card">
        <h2 className="h2 mb-1">Surgeon-entered findings</h2>
        <p className="mb-3 text-xs text-slate-500">Each save is kept with name and time; earlier values remain in the history.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {mod.findings.map((f) => <FindingField key={`${f.key}:${latest[f.key]?.created_at ?? ""}`} def={f} current={latest[f.key]} onSave={(v) => saveFinding(f.key, v)} />)}
        </div>
        {mod.cautions.length > 0 && <ul className="mt-4 list-disc pl-5 text-xs text-slate-600">{mod.cautions.map((c) => <li key={c}>{c}</li>)}</ul>}
      </section>
    </div>
  );
}

/** Single checklist of required views; a session cannot be marked complete while one is missing. */
function ViewChecklist({ views, images, complete, onComplete }: { views: ViewId[]; images: Img[]; complete: boolean; onComplete: () => void }) {
  const done = new Set(images.map((i) => i.view));
  const missing = views.filter((v) => !done.has(v));
  return (
    <section className="card flex flex-wrap items-center gap-3">
      <h2 className="h2 mr-2">Required views</h2>
      <ul className="flex flex-wrap gap-2">{views.map((v) => <li key={v} className={`chip ${done.has(v) ? "chip-ok" : "chip-gold"}`}>{done.has(v) ? "✓" : "○"} {VIEW_LABELS[v]}</li>)}</ul>
      <div className="ml-auto">
        {complete ? <span className="chip chip-ok">Session complete</span>
          : <button className="btn-primary" disabled={missing.length > 0} onClick={onComplete} title={missing.length ? `Missing: ${missing.map((v) => VIEW_LABELS[v]).join(", ")}` : undefined}>
              {missing.length ? `${missing.length} view${missing.length > 1 ? "s" : ""} missing` : "Mark session complete"}
            </button>}
      </div>
    </section>
  );
}

function exportCsv(d: Data) {
  const rows = [["image_id", "view", "measurement_id", "name", "side", "value", "unit", "normalised_value", "normalised_by", "calibration", "confidence", "flags", "protocol_version"]];
  for (const im of d.images) for (const r of d.measurements?.[im.id] ?? []) rows.push([im.id, im.view, r.id, r.name, r.side, r.value?.toString() ?? "", r.unit, r.normalised?.value.toString() ?? "", r.normalised?.by ?? "", r.calibration, r.confidence.toString(), r.flags.join("|"), r.protocolVersion]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
  a.download = `facemetrics-${d.session.id}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function FindingField({ def, current, onSave }: { def: { key: string; label: string; type: string; options?: string[] }; current?: Finding; onSave: (v: string) => Promise<void> }) {
  const [v, setV] = useState(current?.value ?? "");
  return (
    <div>
      <label className="label">{def.label}</label>
      <div className="flex gap-2">
        {def.type === "select" ? <select className="input" value={v} onChange={(e) => setV(e.target.value)}><option value="">—</option>{def.options!.map((o) => <option key={o}>{o}</option>)}</select>
          : def.type === "boolean" ? <select className="input" value={v} onChange={(e) => setV(e.target.value)}><option value="">—</option><option>yes</option><option>no</option></select>
          : <input className="input" value={v} onChange={(e) => setV(e.target.value)} />}
        <button type="button" className="btn-secondary" disabled={v === (current?.value ?? "")} onClick={() => onSave(v)}>Save</button>
      </div>
      {current && <p className="mt-1 text-xs text-slate-500">by {current.entered_by}, {current.created_at}</p>}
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
      <p className="mb-2 text-xs text-slate-500">Latest saved values. A difference is shown only when both sides use the same unit basis; natural asymmetry exists.</p>
      <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-slate-500"><tr><th>Measurement</th><th>Right</th><th>Left</th><th>R − L</th></tr></thead>
        <tbody>{pairs.map(([r, l]) => {
          const a = num(r), b = num(l);
          return (<tr key={r.id} className="border-t border-slate-100"><td className="py-1">{r.name.replace(/ R( |$)/, " ")}</td><td className="font-mono">{formatValue(r)}</td><td className="font-mono">{formatValue(l)}</td>
            <td className="font-mono">{a.basis === b.basis ? (a.v - b.v).toFixed(3) : "different basis"}</td></tr>);
        })}</tbody></table>
    </section>
  );
}
