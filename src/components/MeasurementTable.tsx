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

/** Value against the loaded reference (mean ± 1 SD dark band, ± 2 SD light band). Descriptive only, never an "ideal". */
export function RefGauge({ value, mean, sd }: { value: number; mean: number; sd: number }) {
  const lo = mean - 3 * sd, hi = mean + 3 * sd;
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  const z = (value - mean) / sd;
  return (
    <div className="ref-gauge" role="img" aria-label={`Value is ${z.toFixed(1)} standard deviations from the reference mean`}>
      <span className="ref-band2" style={{ left: pos(mean - 2 * sd), right: `calc(100% - ${pos(mean + 2 * sd)})` }} />
      <span className="ref-band1" style={{ left: pos(mean - sd), right: `calc(100% - ${pos(mean + sd)})` }} />
      <span className="ref-mean" style={{ left: pos(mean) }} />
      <span className={`ref-mark ${Math.abs(z) > 2 ? "is-out" : ""}`} style={{ left: pos(value) }} />
    </div>
  );
}

const SIDE_TEXT: Record<string, string> = { R: "Right", L: "Left", midline: "Midline", bilateral: "Both sides" };

export default function MeasurementTable({ results, sex, extraRefs = [], population, activeId = null, onActivate }: { results: MeasurementResult[]; sex?: "M" | "F"; extraRefs?: ReferenceRange[]; population?: string; activeId?: string | null; onActivate?: (id: string | null) => void }) {
  if (!results.length) return <p className="text-sm text-muted">No measurements for this view yet.</p>;
  const rows = results.map((r) => {
    const all = findReferences(r.id, sex, extraRefs, population);
    const refs = r.value === null ? [] : all.filter((x) => x.unit === r.unit);
    const needsCal = r.value === null && r.unit === "mm" && all.length > 0;
    const conf = r.confidence < 0.6 ? "conf-low" : r.confidence < 0.8 ? "conf-mid" : "conf-good";
    const gaugeRef = r.value !== null ? refs.find((x) => x.mean !== undefined && x.sd) : undefined;
    return { r, refs, needsCal, conf, gaugeRef };
  });
  const toggle = (id: string) => onActivate?.(activeId === id ? null : id);
  const refText = (x: ReferenceRange, r: MeasurementResult) => (
    <>{x.mean}{x.sd ? ` ± ${x.sd}` : ""} {x.unit}{x.sd && r.value !== null ? ` (z ${((r.value - x.mean!) / x.sd).toFixed(1)})` : ""} ({x.sex}, {x.population}; {x.source.doi ? <a className="link" href={`https://doi.org/${x.source.doi}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>source</a> : x.source.citation})</>
  );

  return (
    <div className="@container">
      {/* Narrow spaces (phones, side columns): one card per measurement */}
      <div className="grid gap-2 @3xl:hidden">
        {rows.map(({ r, refs, needsCal, conf, gaugeRef }) => (
          <div key={r.id} className="m-card" data-active={activeId === r.id} onClick={() => toggle(r.id)}>
            <button type="button" aria-pressed={activeId === r.id} onClick={(e) => { e.stopPropagation(); toggle(r.id); }} className="flex w-full items-start justify-between gap-3 rounded-lg text-left">
              <div className="min-w-0">
                <div className="font-semibold leading-snug text-ink">{r.name}</div>
                <div className="mt-0.5 text-[11px] text-muted">{SIDE_TEXT[r.side] ?? r.side} · {r.formula}</div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="value-pill text-[0.8rem]">{formatValue(r)}</span>
                <span className={`value-pill ${conf}`} title="Confidence">conf {r.confidence.toFixed(2)}</span>
              </div>
            </button>
            {gaugeRef && (
              <div className="mt-2.5">
                <RefGauge value={r.value!} mean={gaugeRef.mean!} sd={gaugeRef.sd!} />
                <div className="mt-1 text-[11px] text-muted">Indian reference (descriptive): {refText(gaugeRef, r)}</div>
              </div>
            )}
            {!gaugeRef && refs.length > 0 && <div className="mt-2 text-[11px] text-muted">Indian reference (descriptive): {refText(refs[0], r)}</div>}
            {needsCal && <div className="mt-2 text-[11px] text-muted">Reference available after calibration</div>}
            {r.flags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.flags.map((f) => <span key={f} className="value-pill conf-mid">{flagText(f)}</span>)}</div>}
          </div>
        ))}
      </div>

      {/* Wide spaces: full table */}
      <div className="hidden overflow-x-auto @3xl:block">
        <table className="data-table">
          <thead>
            <tr><th>Measurement</th><th>Side</th><th>Value</th><th>Conf.</th><th>Indian reference (descriptive)</th><th>Flags</th></tr>
          </thead>
          <tbody>
            {rows.map(({ r, refs, needsCal, conf, gaugeRef }) => (
              <tr key={r.id} aria-selected={activeId === r.id} className={onActivate ? "cursor-pointer" : ""} onClick={() => toggle(r.id)}>
                <td><div className="font-semibold">{r.name}</div><div className="text-xs text-muted">{r.formula}</div></td>
                <td>{r.side}</td>
                <td className="font-mono"><span className="value-pill">{formatValue(r)}</span></td>
                <td className="font-mono"><span className={`value-pill ${conf}`}>{r.confidence.toFixed(2)}</span></td>
                <td className="text-xs">
                  {gaugeRef && <div className="mb-1.5 max-w-[220px]"><RefGauge value={r.value!} mean={gaugeRef.mean!} sd={gaugeRef.sd!} /></div>}
                  {refs.length ? refs.map((x, i) => <div key={i}>{refText(x, r)}</div>)
                    : needsCal ? <span className="text-muted">available after calibration</span> : <span className="text-muted">none loaded</span>}
                </td>
                <td className="text-xs">{r.flags.map((f) => <span key={f} className="value-pill conf-mid mr-1">{flagText(f)}</span>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
