"use client";

import type { MeasurementResult, ReferenceRange } from "@/lib/types";
import { findReferences, rangePosition, refValueText } from "@/lib/reference/india";
import { LANDMARK_BY_ID } from "@/lib/landmarks/catalog";
import { formatMmWithMargin } from "@/lib/measure/scaleCheck";

const FLAG_TEXT: Record<string, string> = {
  uncalibrated_mm_suppressed: "no mm yet – set a scale",
  estimated_scale: "mm estimated",
  requires_natural_head_position_or_FH_level: "depends on head position",
  trichion_is_mesh_surrogate_place_hairline_manually: "hairline guessed – place Tr by hand",
  facial_width_is_mesh_surrogate: "face width estimated from the face outline",
  corneal_reflex_protocol_required: "needs the corneal light-reflex photo",
  not_computable: "could not be worked out",
  gonion_is_contour_surrogate: "jaw angle point estimated from the outline",
  "2D_projection_prominence_best_with_calibrated_3D": "flat photo – a 3D scan is more exact",
  clinician_measured: "measured by you",
};

const abbr = (id: string) => { const d = LANDMARK_BY_ID[id]; return d ? `${d.abbreviation}${d.side !== "midline" ? ` ${d.side}` : ""}` : id; };

export function flagText(f: string) {
  if (f.startsWith("low_confidence_landmark:")) return `check point ${abbr(f.split(":")[1])}`;
  if (f.startsWith("missing_landmark:")) return `place point ${abbr(f.split(":")[1])}`;
  return FLAG_TEXT[f] ?? f.replace(/_/g, " ");
}

const isEstimated = (r: MeasurementResult) => r.flags.includes("estimated_scale");

/** One-line value for reports and lists. */
export function formatValue(r: MeasurementResult): string {
  if (r.value === null) return r.normalised ? `${r.normalised.value.toFixed(2)} × ${r.normalised.by} (no mm scale)` : "—";
  if (r.unit === "mm") {
    const pct = r.calibration === "scale_reference" ? (isEstimated(r) ? 8 : 2) : 0;
    return pct ? formatMmWithMargin(r.value, pct, isEstimated(r)) : `${r.value.toFixed(1)} mm`;
  }
  return r.unit === "deg" ? `${r.value.toFixed(1)}°` : r.unit === "%" ? `${r.value.toFixed(1)} %` : r.value.toFixed(3);
}

/** Main value and a smaller second line (the ratio, or why there are no mm). */
export function valueParts(r: MeasurementResult): { main: string; sub?: string } {
  const ratio = r.normalised ? `${r.normalised.value.toFixed(2)} × ${r.normalised.by}` : undefined;
  if (r.value === null && r.unit === "mm") return { main: "Set scale to see mm", sub: ratio ? `For now: ${ratio}` : undefined };
  if (r.value === null) return { main: "—" };
  return { main: formatValue(r), sub: r.unit === "mm" && ratio ? `= ${ratio}` : undefined };
}

const RELIABILITY = (c: number) => (c < 0.6 ? { cls: "conf-low", text: "Review points" } : c < 0.8 ? { cls: "conf-mid", text: "Check points" } : { cls: "conf-good", text: "Reliable" });

/** Short plain explanation shown above the measurements. */
export function NumbersExplainer() {
  return (
    <details className="mb-3 rounded-2xl bg-[#f6f3fc] p-3 text-xs text-ink">
      <summary className="cursor-pointer font-semibold text-brand-deep">What these numbers mean</summary>
      <ul className="mt-2 list-disc space-y-1.5 pl-4">
        <li><b>mm</b> are real millimetres. A photo has no size of its own, so the app needs a scale first: the printed card or a ruler in the photo, one caliper reading on the patient, or an estimate from the iris (about 11.7 mm across in adults). Values marked <b>≈ … (est.)</b> come from an estimated scale and can be off by several percent.</li>
        <li><b>Angles (°)</b> and <b>ratios</b> need no scale and are shown straight away. Before a scale is set, each distance is also shown as a multiple of another distance on the same face, for example 0.95 × the inner-eye-corner width.</li>
        <li><b>Reference</b> values come from published papers on Indian adults (mean ± SD) from the reference books shared by Dr Drishti (Ghaisas, Indian Ethnic Rhinoplasty; Daniel, Mastering Rhinoplasty) and from her facial anthropometry master table (Kerala cohort means and commonly cited ranges). Each one names its paper, its book and page, or the section of the table. The bar shows where this patient sits: the dark band is ± 1 SD, the light band ± 2 SD. Where a book gives a range (for example 90–95°), the line says whether this photo is below, within or above it. &quot;Aesthetic ideal&quot; marks a target from a surgical textbook or a commonly cited aesthetic guide, not an average of real people. None of these is a surgical target on its own.</li>
        <li><b>Reliable / Check points / Review points</b> tell you how sure the automatic point finder is about the points behind that number. Drag a point to correct it; corrected points count as reliable.</li>
      </ul>
    </details>
  );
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

const POS_TEXT = { below: "this photo is below the range", within: "this photo is within the range", above: "this photo is above the range" } as const;

const SIDE_TEXT: Record<string, string> = { R: "Right", L: "Left", midline: "Midline", bilateral: "Both sides" };

export default function MeasurementTable({ results, sex, extraRefs = [], population, activeId = null, onActivate, emptyText }: { results: MeasurementResult[]; sex?: "M" | "F"; extraRefs?: ReferenceRange[]; population?: string; activeId?: string | null; onActivate?: (id: string | null) => void; emptyText?: string }) {
  if (!results.length) return <p className="text-sm text-muted">{emptyText ?? "No measurements for this view yet."}</p>;
  const rows = results.map((r) => {
    const all = findReferences(r.id, sex, extraRefs, population);
    const refs = r.value === null ? [] : all.filter((x) => x.unit === r.unit);
    const needsCal = r.value === null && r.unit === "mm" && all.length > 0;
    const conf = RELIABILITY(r.confidence);
    const gaugeRef = r.value !== null ? refs.find((x) => x.mean !== undefined && x.sd) : undefined;
    return { r, refs, needsCal, conf, gaugeRef };
  });
  const toggle = (id: string) => onActivate?.(activeId === id ? null : id);
  const refText = (x: ReferenceRange, r: MeasurementResult) => {
    const z = x.mean !== undefined && x.sd && r.value !== null ? ` (z ${((r.value - x.mean) / x.sd).toFixed(1)})` : "";
    const pos = rangePosition(r.value, x);
    const where = x.book ?? (x.source.doi ? null : x.source.citation);
    return (
      <>{x.kind === "ideal" ? "Aesthetic ideal " : ""}<b className="font-semibold text-ink">{refValueText(x)}</b>{z}{pos ? ` (${POS_TEXT[pos]})` : ""} · {x.sex === "all" ? "both sexes" : x.sex === "M" ? "men" : "women"}{x.kind === "ideal" ? "" : `, ${x.population}`} · {where && <span>{where}</span>}{where && x.source.doi ? " · " : ""}{x.source.doi ? <a className="link" href={`https://doi.org/${x.source.doi}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{/^10\.1007\/978-/.test(x.source.doi) ? "book" : "paper"}</a> : null}</>
    );
  };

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
                <Value r={r} />
                <span className={`value-pill ${conf.cls}`} title={`Point finder confidence ${r.confidence.toFixed(2)}`}>{conf.text}</span>
              </div>
            </button>
            {gaugeRef && (
              <div className="mt-2.5">
                <RefGauge value={r.value!} mean={gaugeRef.mean!} sd={gaugeRef.sd!} />
                <div className="mt-1 text-[11px] text-muted">Reference: {refText(gaugeRef, r)}</div>
              </div>
            )}
            {refs.filter((x) => x !== gaugeRef).map((x, i) => <div key={i} className="mt-1.5 text-[11px] text-muted">Reference: {refText(x, r)}</div>)}
            {needsCal && <div className="mt-2 text-[11px] text-muted">A published reference exists. Set a scale to compare in mm.</div>}
            {!needsCal && !refs.length && r.value !== null && !r.id.startsWith("custom_") && <div className="mt-2 text-[11px] text-muted">No published reference yet.</div>}
            {r.flags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.flags.map((f) => <span key={f} className="value-pill conf-mid">{flagText(f)}</span>)}</div>}
          </div>
        ))}
      </div>

      {/* Wide spaces: full table */}
      <div className="hidden overflow-x-auto @3xl:block">
        <table className="data-table">
          <thead>
            <tr><th>Measurement</th><th>Side</th><th>Value</th><th>Points</th><th>Reference (descriptive)</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map(({ r, refs, needsCal, conf, gaugeRef }) => (
              <tr key={r.id} aria-selected={activeId === r.id} className={onActivate ? "cursor-pointer" : ""} onClick={() => toggle(r.id)}>
                <td><div className="font-semibold">{r.name}</div><div className="text-xs text-muted">{r.formula}</div></td>
                <td>{SIDE_TEXT[r.side] ?? r.side}</td>
                <td><Value r={r} /></td>
                <td><span className={`value-pill ${conf.cls}`} title={`Point finder confidence ${r.confidence.toFixed(2)}`}>{conf.text}</span></td>
                <td className="text-xs">
                  {gaugeRef && <div className="mb-1.5 max-w-[220px]"><RefGauge value={r.value!} mean={gaugeRef.mean!} sd={gaugeRef.sd!} /></div>}
                  {refs.length ? refs.map((x, i) => <div key={i} className="mb-1">{refText(x, r)}</div>)
                    : needsCal ? <span className="text-muted">Published reference exists; set a scale to compare in mm</span> : r.id.startsWith("custom_") ? null : <span className="text-muted">No published reference yet</span>}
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

function Value({ r }: { r: MeasurementResult }) {
  const { main, sub } = valueParts(r);
  return (
    <span className="inline-flex flex-col items-end gap-0.5 text-right @3xl:items-start @3xl:text-left">
      <span className={`value-pill text-[0.8rem] ${r.value === null && r.unit === "mm" ? "opacity-80" : ""}`}>{main}</span>
      {sub && <span className="text-[10.5px] leading-tight text-muted">{sub}</span>}
    </span>
  );
}
