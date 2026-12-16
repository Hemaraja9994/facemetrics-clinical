import type { Point } from "../types";

/** Facial regions for the symmetry map, each with the paired landmarks (without the _R/_L suffix) it uses. */
export const SYMMETRY_REGIONS: { id: string; label: string; pairs: string[] }[] = [
  { id: "brows", label: "Brows", pairs: ["brm", "brc", "brl"] },
  { id: "eyes", label: "Eyes and lids", pairs: ["ex", "pupil", "ulm", "llm"] },
  { id: "nose", label: "Nose base", pairs: ["al", "sbal"] },
  { id: "mouth", label: "Mouth", pairs: ["ch", "cph"] },
  { id: "jaw", label: "Cheek and jaw", pairs: ["zy", "go", "jaw1", "jaw2", "jaw3"] },
];

export interface SymmetryPoint { pair: string; region: string; right: Point; left: Point; /** right point reflected across the midline */ mirrored: Point; value: number }
export interface SymmetryRegion { id: string; label: string; value: number | null; n: number }
/** One session's frontal photo and its symmetry, as /api/subjects/[id]/symmetry returns it. */
export interface SymmetrySession { session_id: string; timepoint: string; days_from_surgery: number | null; date: string; image_id: string; width: number; height: number; checked: boolean; result: SymmetryResult }

export interface SymmetryResult { regions: SymmetryRegion[]; points: SymmetryPoint[]; overall: number | null; midline: { a: Point; b: Point } }

/**
 * Left–right symmetry from a frontal landmark set. The facial midline is the perpendicular bisector of the
 * two endocanthion points; each right-side point is reflected across it and its distance from the matching
 * left-side point is expressed as a percentage of the intercanthal width (so it needs no calibration).
 * 0 means mirror-perfect; natural faces are never 0. Returns null values when the eye corners are missing.
 */
export function computeSymmetry(pts: Record<string, Point>): SymmetryResult | null {
  const r = pts.en_R, l = pts.en_L;
  if (!r || !l) return null;
  const dx = l.x - r.x, dy = l.y - r.y;
  const icd = Math.hypot(dx, dy);
  if (!(icd > 0)) return null;
  const ux = dx / icd, uy = dy / icd; // unit vector across the face
  const mx = (r.x + l.x) / 2, my = (r.y + l.y) / 2;
  const reflect = (p: Point): Point => {
    const d = (p.x - mx) * ux + (p.y - my) * uy; // signed distance from the midline along the eye line
    return { x: p.x - 2 * d * ux, y: p.y - 2 * d * uy };
  };
  const points: SymmetryPoint[] = [];
  for (const reg of SYMMETRY_REGIONS) {
    for (const pair of reg.pairs) {
      const a = pts[`${pair}_R`], b = pts[`${pair}_L`];
      if (!a || !b) continue;
      const m = reflect(a);
      points.push({ pair, region: reg.id, right: a, left: b, mirrored: m, value: (Math.hypot(m.x - b.x, m.y - b.y) / icd) * 100 });
    }
  }
  const regions = SYMMETRY_REGIONS.map((reg) => {
    const vs = points.filter((p) => p.region === reg.id).map((p) => p.value);
    return { id: reg.id, label: reg.label, n: vs.length, value: vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : null };
  });
  const all = points.map((p) => p.value);
  // Midline drawn through the eye-corner midpoint, perpendicular to the eye line, over about 2.6 intercanthal widths.
  const half = icd * 1.3;
  return {
    regions, points,
    overall: all.length ? all.reduce((s, v) => s + v, 0) / all.length : null,
    midline: { a: { x: mx + uy * half * 0.6, y: my - ux * half * 0.6 }, b: { x: mx - uy * half * 2, y: my + ux * half * 2 } },
  };
}

/**
 * Single-hue sequential scale (light violet → deep violet) for asymmetry %, with fixed bands so panels
 * across follow-ups compare directly. Bands: under 3, 3–6, 6–10, 10–15, 15 and over.
 */
export const SYMMETRY_BANDS = [
  { max: 3, color: "#e4dcfb", label: "under 3%" },
  { max: 6, color: "#bba6f4", label: "3–6%" },
  { max: 10, color: "#8f6cea", label: "6–10%" },
  { max: 15, color: "#5b30d9", label: "10–15%" },
  { max: Infinity, color: "#2e1677", label: "15% or more" },
];
export const symmetryColor = (v: number) => (SYMMETRY_BANDS.find((b) => v < b.max) ?? SYMMETRY_BANDS[SYMMETRY_BANDS.length - 1]).color;
