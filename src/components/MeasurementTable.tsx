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
  if (!results.length) return <p className="text-sm text-muted">No measurements for this view yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr><th>Measurement</th><th>Side</th><th>Value</th><th>Conf.</th><th>Indian reference (descriptive)</th><th>Flags</th></tr>
        </thead>
        <tbody>
          {results.map((r) => {
            const all = findReferences(r.id, sex, extraRefs, population);
            const refs = r.value === null ? [] : all.filter((x) => x.unit === r.unit);
            const needsCal = r.value === null && r.unit === "mm" && all.length > 0;
            const conf = r.confidence < 0.6 ? "conf-low" : r.confidence < 0.8 ? "conf-mid" : "conf-good";
            return (
              <tr key={r.id}>
                <td><div className="font-semibold">{r.name}</div><div className="text-xs text-muted">{r.formula}</div></td>
                <td>{r.side}</td>
                <td className="font-mono"><span className="value-pill">{formatValue(r)}</span></td>
                <td className="font-mono"><span className={`value-pill ${conf}`}>{r.confidence.toFixed(2)}</span></td>
                <td className="text-xs">
                  {refs.length ? refs.map((x, i) => (
                    <div key={i}>{x.mean}{x.sd ? ` ± ${x.sd}` : ""} {x.unit}{x.sd && r.value !== null ? ` (z ${((r.value - x.mean!) / x.sd).toFixed(1)})` : ""} ({x.sex}, {x.population}; {x.source.doi ? <a className="link" href={`https://doi.org/${x.source.doi}`} target="_blank" rel="noreferrer">source</a> : x.source.citation})</div>
                  )) : needsCal ? <span className="text-muted">available after calibration</span> : <span className="text-muted">none loaded</span>}
                </td>
                <td className="text-xs">{r.flags.map((f) => <span key={f} className="value-pill conf-mid mr-1">{flagText(f)}</span>)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
