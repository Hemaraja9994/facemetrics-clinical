import type { Point } from "../types";
import { REGION_MESH } from "./regionDefs";
import { applySimilarity, type Similarity } from "../measure/geometry";
import { rgbToLab } from "./change";

export const REGION_LABELS: Record<string, string> = {
  nasal_dorsum: "Nasal dorsum", nasal_tip: "Nasal tip", alar_R: "Ala (R)", alar_L: "Ala (L)", perinasal_R: "Perinasal (R)", perinasal_L: "Perinasal (L)",
  infraorbital_R: "Infraorbital (R)", infraorbital_L: "Infraorbital (L)", periorbital_R: "Periorbital (R)", periorbital_L: "Periorbital (L)",
  cheek_R: "Cheek (R)", cheek_L: "Cheek (L)", upper_lip: "Upper lip", lower_lip: "Lower lip", chin: "Chin", jawline_R: "Jawline (R)", jawline_L: "Jawline (L)", forehead: "Forehead",
};

/** Andrew's monotone-chain convex hull. */
export function convexHull(pts: Point[]): Point[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [], upper: Point[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

export function polygonArea(poly: Point[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; a += poly[i].x * poly[j].y - poly[j].x * poly[i].y; }
  return Math.abs(a) / 2;
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Region polygons (pixel coords) from a stored mesh ([x, y] per vertex). */
export function regionPolygons(mesh: [number, number][], transform?: Similarity): Record<string, Point[]> {
  const out: Record<string, Point[]> = {};
  for (const [k, idx] of Object.entries(REGION_MESH)) {
    const pts = idx.filter((i) => mesh[i]).map((i) => ({ x: mesh[i][0], y: mesh[i][1] }));
    if (pts.length < 3) continue;
    out[k] = convexHull(transform ? pts.map((q) => applySimilarity(transform, q)) : pts);
  }
  return out;
}

export interface RegionChange {
  region: string;
  areaChangePct: number | null; // projected area change after registration (descriptive contour/swelling proxy)
  meanDeltaA: number | null; // mean Δa* (redness) inside the baseline region
  meanDeltaL: number | null; // mean ΔL* (lightness)
  changedFrac: number | null; // fraction of pixels with |Δa*| ≥ 5 (perceptible colour change)
}

/**
 * Region-level change between baseline (A) and registered follow-up (B).
 * Pixel buffers are the aligned, equally sized RGBA renders used for the colour map
 * (scale k from image pixels to buffer pixels); `shift` is the global exposure shift to remove.
 */
export function regionChanges(
  polysA: Record<string, Point[]>, polysB: Record<string, Point[]>,
  pix?: { a: ArrayLike<number>; b: ArrayLike<number>; width: number; height: number; k: number; shift?: { a: number; L: number } },
): RegionChange[] {
  const out: RegionChange[] = [];
  for (const [r, pa] of Object.entries(polysA)) {
    const pb = polysB[r];
    const areaA = polygonArea(pa);
    const areaChangePct = pb && areaA > 0 ? ((polygonArea(pb) - areaA) / areaA) * 100 : null;
    let meanDeltaA: number | null = null, meanDeltaL: number | null = null, changedFrac: number | null = null;
    if (pix) {
      const scaled = pa.map((q) => ({ x: q.x * pix.k, y: q.y * pix.k }));
      const xs = scaled.map((q) => q.x), ys = scaled.map((q) => q.y);
      let sa = 0, sl = 0, n = 0, ch = 0;
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(pix.height - 1, Math.ceil(Math.max(...ys))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(pix.width - 1, Math.ceil(Math.max(...xs))); x++) {
          if (!pointInPolygon({ x, y }, scaled)) continue;
          const i = (y * pix.width + x) * 4;
          if (pix.b[i + 3] === 0) continue;
          const A = rgbToLab(pix.a[i], pix.a[i + 1], pix.a[i + 2]);
          const B = rgbToLab(pix.b[i], pix.b[i + 1], pix.b[i + 2]);
          const da = B[1] - A[1] - (pix.shift?.a ?? 0);
          sa += da; sl += B[0] - A[0] - (pix.shift?.L ?? 0); n++;
          if (Math.abs(da) >= 5) ch++;
        }
      }
      if (n) { meanDeltaA = sa / n; meanDeltaL = sl / n; changedFrac = ch / n; }
    }
    out.push({ region: r, areaChangePct, meanDeltaA, meanDeltaL, changedFrac });
  }
  return out;
}
