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
  return r.unit === "deg" ? `${r.value.toFixed(1)}°` : r.unit === "mm" ? `${r.value.toFixed(1)} mm` : r.unit === "%" ? `${r.value.toFixed(1)} %` : r.value.toFixed(3);
}

/** Measurement list: each value is a large paper plate (never glassy text over a face). */
export default function MeasurementTable({ results, sex, extraRefs = [], population }: { results: MeasurementResult[]; sex?: "M" | "F"; extraRefs?: ReferenceRange[]; population?: string }) {
  if (!results.length) return <p className="text-sm text-[var(--text-muted)]">No measurements for this view yet.</p>;
  return (
    <ul className="space-y-2">
      {results.map((r) => {
        const all = findReferences(r.id, sex, extraRefs, population);
        const refs = r.value === null ? [] : all.filter((x) => x.unit === r.unit);
        const needsCal = r.value === null && r.unit === "mm" && all.length > 0;
        const conf = r.confidence < 0.6 ? "chip-danger" : r.confidence < 0.8 ? "chip-gold" : "chip-ok";
        return (
          <li key={r.id} className="rounded-2xl border border-[var(--stroke)] bg-[rgba(7,19,28,0.35)] p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 basis-40">
                <div className="font-semibold text-[var(--paper)]">{r.name}</div>
                <div className="text-xs text-[var(--text-faint)]">{r.side} · {r.formula}</div>
              </div>
              <span className={`paper max-w-full px-3 py-1.5 font-semibold ${r.value === null ? "text-sm" : "text-lg"}`}>{formatValue(r)}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className={`chip ${conf} !min-h-[26px] num`}>conf {r.confidence.toFixed(2)}</span>
              {refs.map((x, i) => (
                <span key={i} className="text-[var(--text-muted)]">ref <span className="num">{x.mean}{x.sd ? ` ± ${x.sd}` : ""} {x.unit}{x.sd && r.value !== null ? ` (z ${((r.value - x.mean!) / x.sd).toFixed(1)})` : ""}</span> ({x.sex}, {x.population}; {x.source.doi ? <a className="underline" href={`https://doi.org/${x.source.doi}`} target="_blank" rel="noreferrer">source</a> : x.source.citation})</span>
              ))}
              {needsCal && <span className="text-[var(--text-faint)]">reference available after calibration</span>}
              {r.flags.map((f) => <span key={f} className="chip chip-gold !min-h-[26px]">{flagText(f)}</span>)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
