import type { Landmark, MeasurementResult, Point } from "../types";
import { applySimilarity, dist, fitSimilarity, type Similarity } from "../measure/geometry";

/**
 * Serial comparison (App Brief AI-4). Landmark-based rigid (similarity)
 * registration of the follow-up image onto the baseline, using points that
 * surgery on the target region should not move. Reports residual error so a
 * poorly matched pair is visible – the Measurement Guide warns that pose,
 * lighting and distance can mimic change.
 */
export const STABLE_POINTS: Record<string, string[]> = {
  default: ["en_R", "en_L", "ex_R", "ex_L", "g", "n"],
  // For eyelid surgery the canthi may move: use forehead/nose/mouth instead
  blepharoplasty_brow: ["g", "n", "sn", "ch_R", "ch_L", "me"],
};

export interface Registration {
  transform: Similarity; // maps follow-up (B) pixel coords → baseline (A) pixel coords
  usedPoints: string[];
  residualNorm: number; // RMS residual / baseline intercanthal distance
  acceptable: boolean;
  scale: number;
  rotationDeg: number;
}

export function registerLandmarks(a: Landmark[], b: Landmark[], stable = STABLE_POINTS.default): Registration | null {
  const A = Object.fromEntries(a.map((l) => [l.id, l]));
  const B = Object.fromEntries(b.map((l) => [l.id, l]));
  const ids = stable.filter((id) => A[id] && B[id]);
  if (ids.length < 3) return null;
  const t = fitSimilarity(ids.map((i) => B[i]), ids.map((i) => A[i]));
  const res = Math.sqrt(ids.reduce((s, i) => s + dist(applySimilarity(t, B[i]), A[i]) ** 2, 0) / ids.length);
  const norm = A.en_R && A.en_L ? dist(A.en_R, A.en_L) : 1;
  const residualNorm = res / norm;
  return { transform: t, usedPoints: ids, residualNorm, acceptable: residualNorm < 0.05, scale: t.s, rotationDeg: (t.theta * 180) / Math.PI };
}

export interface Displacement { id: string; from: Point; to: Point; magnitudeNorm: number; dxNorm: number; dyNorm: number }

/** Displacement of each shared landmark after registration, normalised by baseline intercanthal distance. */
export function landmarkDisplacements(a: Landmark[], b: Landmark[], reg: Registration): Displacement[] {
  const A = Object.fromEntries(a.map((l) => [l.id, l]));
  const norm = A.en_R && A.en_L ? dist(A.en_R, A.en_L) : 1;
  return b.filter((l) => A[l.id]).map((l) => {
    const to = applySimilarity(reg.transform, l);
    const from = A[l.id];
    return { id: l.id, from, to, magnitudeNorm: dist(from, to) / norm, dxNorm: (to.x - from.x) / norm, dyNorm: (to.y - from.y) / norm };
  });
}

export interface Delta { id: string; name: string; unit: string; baseline: number | null; followUp: number | null; absChange: number | null; pctChange: number | null; basis: "value" | "normalised" }

/**
 * Change in each measurement. Percentage change is given only when it is
 * mathematically meaningful: ratio-scale quantities (distances, ratios) with
 * a non-zero baseline. Angles, signed offsets and asymmetry indices get
 * absolute change only.
 */
export function measurementDeltas(a: MeasurementResult[], b: MeasurementResult[]): Delta[] {
  const B = Object.fromEntries(b.map((r) => [r.id, r]));
  return a.filter((r) => B[r.id]).map((r) => {
    const s = B[r.id];
    const useNorm = r.value === null || s.value === null;
    const va = useNorm ? r.normalised?.value ?? null : r.value;
    const vb = useNorm ? s.normalised?.value ?? null : s.value;
    const abs = va !== null && vb !== null ? vb - va : null;
    const ratioScale = r.kind === "distance" || r.kind === "ratio";
    const pct = abs !== null && ratioScale && va !== null && va > 0 && vb! > 0 ? (abs / va) * 100 : null;
    return { id: r.id, name: r.name, unit: useNorm ? `× ${r.normalised?.by ?? "normaliser"}` : r.unit, baseline: va, followUp: vb, absChange: abs, pctChange: pct, basis: useNorm ? "normalised" : "value" };
  });
}

/** sRGB (0..255) → CIELAB (D65). Used for the descriptive colour-change map (redness / bruising). */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Per-pixel colour change between two ALIGNED RGBA buffers of equal size.
 * Returns Δa* (redness change: + = redder) and ΔL* (+ = lighter), after
 * removing the global exposure/white-balance shift. The shift is the MEDIAN
 * change over the masked area, so a localised bruise does not bias it.
 */
export function colourChange(a: ArrayLike<number>, b: ArrayLike<number>, n: number, mask?: ArrayLike<number>) {
  const da = new Float32Array(n), dL = new Float32Array(n);
  const sa: number[] = [], sL: number[] = [];
  const step = Math.max(1, Math.floor(n / 20000)); // sample for the median
  for (let i = 0; i < n; i++) {
    if (mask && !mask[i]) continue;
    const A = rgbToLab(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]);
    const B = rgbToLab(b[i * 4], b[i * 4 + 1], b[i * 4 + 2]);
    da[i] = B[1] - A[1]; dL[i] = B[0] - A[0];
    if (i % step === 0) { sa.push(da[i]); sL.push(dL[i]); }
  }
  const ma = median(sa), mL = median(sL);
  for (let i = 0; i < n; i++) { if (mask && !mask[i]) continue; da[i] -= ma; dL[i] -= mL; }
  return { deltaA: da, deltaL: dL, globalShift: { a: ma, L: mL } };
}

export function median(v: number[]): number {
  if (!v.length) return 0;
  const s = [...v].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
