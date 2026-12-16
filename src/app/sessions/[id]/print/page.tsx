"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { flagText, formatValue } from "@/components/MeasurementTable";
import { api, imageUrl } from "@/lib/client/api";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { MeasurementResult, ModuleId, ViewId } from "@/lib/types";

interface Data {
  session: { id: string; subject_id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; procedure: string | null; created_at: string };
  images: { id: string; view: ViewId; captured_at: string; quality_passed: number }[];
  findings: { key: string; value: string | null; entered_by: string; created_at: string }[];
  measurements: Record<string, MeasurementResult[]>;
}

/** Print-ready summary: black text on white (not a screenshot of the dark UI). */
export default function PrintSummary() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => { let a = true; api<Data>(`/api/sessions/${id}`).then((x) => a && setD(x)).catch(() => {}); return () => { a = false; }; }, [id]);
  if (!d) return <p>Loading…</p>;
  const mod = MODULE_BY_ID[d.session.module];
  const latestFindings: Record<string, Data["findings"][number]> = {};
  for (const f of d.findings) latestFindings[f.key] = f;
  const labelOf = (k: string) => mod.findings.find((f) => f.key === k)?.label ?? k.replace(/_/g, " ");
  const latestPerView = mod.views.map((v) => d.images.filter((i) => i.view === v).at(-1)).filter(Boolean) as Data["images"];

  return (
    <div className="print-sheet mx-auto max-w-[210mm] bg-white p-8 text-[13px] leading-snug text-black" style={{ fontFamily: "var(--font-sans)" }}>
      <style>{`html,body{background:#fff!important;color:#000} .print-sheet *{color:#000} @page{size:A4;margin:14mm}`}</style>
      <div className="no-print mb-4 flex gap-2"><button className="rounded border border-black px-4 py-2" onClick={() => window.print()}>Print / save as PDF</button><button className="rounded border border-black px-4 py-2" onClick={() => window.close()}>Close</button></div>
      <header className="mb-4 border-b-2 border-black pb-2">
        <h1 className="text-xl font-bold">FaceMetrics Clinical: session summary</h1>
        <p>Subject <b className="num">{d.session.subject_id}</b> · {mod.name} · timepoint {d.session.timepoint}{d.session.days_from_surgery !== null ? ` (day ${d.session.days_from_surgery})` : ""} · session <span className="num">{d.session.id}</span> · {d.session.created_at.slice(0, 10)}</p>
        {d.session.procedure && <p>Procedure: {d.session.procedure}</p>}
        <p className="num text-[11px]">Protocol {PROTOCOL_VERSION} · landmark model {MODEL_VERSION} · mapping {MAPPING_VERSION}</p>
      </header>

      <section className="mb-4 grid grid-cols-4 gap-2">
        {latestPerView.map((im) => (
          <figure key={im.id} className="break-inside-avoid">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(im.id)} alt={VIEW_LABELS[im.view]} className="aspect-[4/3] w-full border border-black object-cover" />
            <figcaption className="text-[11px]">{VIEW_LABELS[im.view]}{im.quality_passed ? "" : " (quality override)"}</figcaption>
          </figure>
        ))}
      </section>

      {latestPerView.map((im) => {
        const res = d.measurements?.[im.id] ?? [];
        if (!res.length) return null;
        const cal = res[0]?.calibration;
        return (
          <section key={im.id} className="mb-4 break-inside-avoid">
            <h2 className="mb-1 font-bold">{VIEW_LABELS[im.view]}: {cal === "none" ? "uncalibrated (ratios, angles and normalised values only)" : `calibrated (${cal})`}</h2>
            <table className="w-full border border-black text-[12px]">
              <thead><tr className="border-b border-black text-left"><th className="px-1">Measurement</th><th className="px-1">Side</th><th className="px-1">Value</th><th className="px-1">Conf.</th><th className="px-1">Notes</th></tr></thead>
              <tbody>{res.map((r) => (
                <tr key={r.id} className="border-b border-gray-400"><td className="px-1">{r.name}</td><td className="px-1">{r.side}</td><td className="num px-1">{formatValue(r)}</td><td className="num px-1">{r.confidence.toFixed(2)}</td><td className="px-1">{r.flags.map(flagText).join("; ")}</td></tr>
              ))}</tbody>
            </table>
          </section>
        );
      })}

      {Object.keys(latestFindings).length > 0 && (
        <section className="mb-4 break-inside-avoid">
          <h2 className="mb-1 font-bold">Clinician-entered findings</h2>
          <ul>{Object.values(latestFindings).map((f) => <li key={f.key}>{labelOf(f.key)}: <b>{f.value ?? "—"}</b> <span className="text-[11px]">({f.entered_by}, {f.created_at})</span></li>)}</ul>
        </section>
      )}

      <footer className="mt-6 border-t border-black pt-2 text-[11px]">
        Quantitative documentation for clinician interpretation. Not a diagnosis, not a treatment recommendation, and not a judgement of outcome. Millimetre values are reported only for calibrated images. Reference ranges are descriptive and population-specific.
      </footer>
    </div>
  );
}
