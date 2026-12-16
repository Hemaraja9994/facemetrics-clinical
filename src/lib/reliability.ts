/**
 * Reliability studies: which landmarks a rater places, and how ratings are turned into
 * paired data for ICC and Bland–Altman. Shared by the rating page, the API and the analysis.
 */
import { LANDMARK_BY_ID } from "./landmarks/catalog";
import { MODULE_BY_ID } from "./modules/registry";
import { blandAltman, icc21, icc31, type BlandAltman, type IccResult } from "./stats/reliability";
import type { MeasurementResult, ModuleId, ViewId } from "./types";

/** Landmarks a rater must place on this view so every measurement (and its normaliser) can be computed. */
export function requiredLandmarks(module: ModuleId, view: ViewId): string[] {
  const ids = new Set<string>();
  for (const d of MODULE_BY_ID[module]?.measurements ?? []) {
    if (!d.views.includes(view)) continue;
    const eps = typeof d.endpoints === "function" ? d.endpoints(view) : d.endpoints;
    eps.forEach((e) => ids.add(e));
    if (d.normaliser) { ids.add(d.normaliser[0]); ids.add(d.normaliser[1]); }
  }
  return [...ids].filter((id) => LANDMARK_BY_ID[id]);
}

/** Value used for reliability: millimetres when calibrated, otherwise the normalised distance. */
export function ratingValue(r: MeasurementResult): { value: number; unit: string } | null {
  if (r.value !== null && Number.isFinite(r.value)) return { value: r.value, unit: r.unit };
  if (r.normalised && Number.isFinite(r.normalised.value)) return { value: r.normalised.value, unit: `ratio to ${r.normalised.by}` };
  return null;
}

export interface RatingRow { item_id: string; code: string; rater_email: string; round: 1 | 2; results: MeasurementResult[] }

export interface MeasureAgreement {
  id: string; name: string; unit: string; n: number;
  icc: IccResult | null; ba: BlandAltman | null;
  /** values per item, column order = raters (inter) or rounds (intra) */
  table: { code: string; values: number[] }[];
}

function valueMap(rows: RatingRow[]) {
  const m = new Map<string, Map<string, { value: number; unit: string; name: string }>>(); // key → measurement id → value
  for (const r of rows) {
    const inner = new Map<string, { value: number; unit: string; name: string }>();
    for (const res of r.results) { const v = ratingValue(res); if (v) inner.set(res.id, { ...v, name: res.name }); }
    m.set(`${r.item_id}|${r.rater_email}|${r.round}`, inner);
  }
  return m;
}

function measurementIds(rows: RatingRow[]): { id: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const r of rows) for (const res of r.results) if (!seen.has(res.id)) seen.set(res.id, res.name);
  return [...seen].map(([id, name]) => ({ id, name }));
}

function build(rows: RatingRow[], columns: { rater: string; round: 1 | 2 }[], kind: "inter" | "intra"): MeasureAgreement[] {
  const vm = valueMap(rows);
  const items = [...new Map(rows.map((r) => [r.item_id, r.code])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  return measurementIds(rows).map(({ id, name }) => {
    const table: MeasureAgreement["table"] = [];
    let unit = "";
    for (const [itemId, code] of items) {
      const vals = columns.map((c) => vm.get(`${itemId}|${c.rater}|${c.round}`)?.get(id));
      if (vals.every((v) => v)) { table.push({ code, values: vals.map((v) => v!.value) }); unit = vals[0]!.unit; }
    }
    const matrix = table.map((t) => t.values);
    let icc: IccResult | null = null, ba: BlandAltman | null = null;
    if (matrix.length >= 2) {
      try { icc = kind === "inter" ? icc21(matrix) : icc31(matrix); } catch { icc = null; }
      try { ba = blandAltman(matrix.map((r) => r[0]), matrix.map((r) => r[1])); } catch { ba = null; }
    }
    return { id, name, unit, n: table.length, icc, ba, table };
  });
}

/** Inter-rater: round 1 ratings by the chosen raters on the same photos – ICC(2,1); Bland–Altman uses the first two raters. */
export function interRater(rows: RatingRow[], raters: string[]): MeasureAgreement[] {
  return build(rows.filter((r) => r.round === 1), raters.map((rater) => ({ rater, round: 1 as const })), "inter");
}

/** Intra-rater: one rater's first and repeat ratings – ICC(3,1); Bland–Altman is round 1 minus round 2. */
export function intraRater(rows: RatingRow[], rater: string): MeasureAgreement[] {
  return build(rows.filter((r) => r.rater_email === rater), [{ rater, round: 1 }, { rater, round: 2 }], "intra");
}

/** Earliest date a rater may repeat an item, given their first rating and the study's gap. */
export function repeatAvailableFrom(firstRatedAt: string, gapDays: number): Date {
  const d = new Date(firstRatedAt.replace(" ", "T") + (firstRatedAt.endsWith("Z") ? "" : "Z"));
  return new Date(d.getTime() + gapDays * 86400000);
}

/** Rows for a CSV export: one line per measurement with ICC, CI and Bland–Altman. */
export function agreementCsv(kind: "inter" | "intra", label: string, rows: MeasureAgreement[]): string {
  const head = ["analysis", "raters_or_rounds", "measurement_id", "measurement", "unit", "n_photos", "icc_form", "icc", "icc_ci95_lower", "icc_ci95_upper",
    "ba_bias", "ba_bias_ci95_lower", "ba_bias_ci95_upper", "ba_sd_diff", "ba_loa_lower", "ba_loa_upper"];
  const f = (x: number | undefined | null) => (x === undefined || x === null || !Number.isFinite(x) ? "" : x.toFixed(4));
  const lines = [head];
  for (const r of rows) lines.push([kind, label, r.id, r.name, r.unit, String(r.n), kind === "inter" ? "ICC(2,1) absolute agreement" : "ICC(3,1) consistency",
    f(r.icc?.value), f(r.icc?.lower), f(r.icc?.upper), f(r.ba?.bias), f(r.ba?.biasCi[0]), f(r.ba?.biasCi[1]), f(r.ba?.sd), f(r.ba?.lower), f(r.ba?.upper)]);
  return lines.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
}
