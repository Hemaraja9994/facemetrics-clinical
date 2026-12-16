"use client";

import type { MeasurementResult, ReferenceRange } from "@/lib/types";
import { findReferences } from "@/lib/reference/india";

const FLAG_TEXT: Record<string, string> = {
  uncalibrated_mm_suppressed: "mm hidden – no calibration",
  requires_natural_head_position_or_FH_level: "depends on head position",
  trichion_is_mesh_surrogate_place_hairline_manually: "Tr* is approximate – place hairline",
  facial_width_is_mesh_surrogate: "face width is a mesh surrogate",
  corneal_reflex_protocol_required: "corneal reflex protocol required",
  not_computable: "not computable",
  gonion_is_contour_surrogate: "gonion is a contour surrogate",
  "2D_projection_prominence_best_with_calibrated_3D": "2D projection – 3D preferred",
};

export function flagText(f: string) {
  if (f.startsWith("low_confidence_landmark:")) return `low-confidence point ${f.split(":")[1]}`;
  if (f.startsWith("missing_landmark:")) return `missing ${f.split(":")[1]}`;
  return FLAG_TEXT[f] ?? f;
}

export function formatValue(r: MeasurementResult): string {
  if (r.value === null) return r.normalised ? `${r.normalised.value.toFixed(3)} × ${r.normalised.by}` : "—";
  const v = r.unit === "deg" ? `${r.value.toFixed(1)}°` : r.unit === "mm" ? `${r.value.toFixed(1)} mm` : r.unit === "%" ? `${r.value.toFixed(1)} %` : r.value.toFixed(3);
  return v;
}

export default function MeasurementTable({ results, sex, extraRefs = [], population }: { results: MeasurementResult[]; sex?: "M" | "F"; extraRefs?: ReferenceRange[]; population?: string }) {
  if (!results.length) return <p className="text-sm text-slate-500">No measurements for this view yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-600">
          <tr><th className="px-2 py-2">Measurement</th><th className="px-2">Side</th><th className="px-2">Value</th><th className="px-2">Conf.</th><th className="px-2">Indian reference (descriptive)</th><th className="px-2">Flags</th></tr>
        </thead>
        <tbody>
          {results.map((r) => {
            const all = findReferences(r.id, sex, extraRefs, population);
            const refs = r.value === null ? [] : all.filter((x) => x.unit === r.unit);
            const needsCal = r.value === null && r.unit === "mm" && all.length > 0;
            return (
              <tr key={r.id} className="border-b border-slate-100 align-top">
                <td className="px-2 py-2"><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.formula}</div></td>
                <td className="px-2 py-2">{r.side}</td>
                <td className="px-2 py-2 font-mono">{formatValue(r)}</td>
                <td className={`px-2 py-2 font-mono ${r.confidence < 0.6 ? "text-red-700" : r.confidence < 0.8 ? "text-amber-700" : "text-emerald-700"}`}>{r.confidence.toFixed(2)}</td>
                <td className="px-2 py-2 text-xs">
                  {refs.length ? refs.map((x, i) => (
                    <div key={i}>{x.mean}{x.sd ? ` ± ${x.sd}` : ""} {x.unit}{x.sd && r.value !== null ? ` (z ${((r.value - x.mean!) / x.sd).toFixed(1)})` : ""} ({x.sex}, {x.population}; {x.source.doi ? <a className="underline" href={`https://doi.org/${x.source.doi}`} target="_blank" rel="noreferrer">source</a> : x.source.citation})</div>
                  )) : needsCal ? <span className="text-slate-500">available after calibration</span> : <span className="text-slate-400">none loaded</span>}
                </td>
                <td className="px-2 py-2 text-xs">{r.flags.map((f) => <span key={f} className="mr-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">{flagText(f)}</span>)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
