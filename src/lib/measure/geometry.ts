import type { Point } from "../types";

/** Pure 2D geometry helpers. All inputs are pixel coordinates (x right, y down). */

export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export const toDeg = (r: number) => (r * 180) / Math.PI;

/** Interior angle at vertex B formed by A–B–C, in degrees (0..180). */
export function angleAt(a: Point, b: Point, c: Point): number {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return NaN;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n));
  return toDeg(Math.acos(cos));
}

/** Angle (0..180°) between direction vectors p1→p2 and q1→q2. */
export function angleBetweenLines(p1: Point, p2: Point, q1: Point, q2: Point): number {
  const origin = { x: 0, y: 0 };
  return angleAt({ x: p2.x - p1.x, y: p2.y - p1.y }, origin, { x: q2.x - q1.x, y: q2.y - q1.y });
}

/** Signed perpendicular distance of P from the line through A and B. Sign = sign of the cross product (P−A)×(B−A); callers that need a side use an explicit axis instead. */
export function signedDistToLine(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return NaN;
  return ((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

/** Projection of P onto the line A→B, returned as a point. */
export function projectOnLine(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/**
 * Facial midline for a frontal image: the perpendicular bisector of the
 * endocanthions, anchored at their midpoint. Returns two points on it
 * (anchor and a point one unit "down" the face).
 */
export function frontalMidline(enR: Point, enL: Point): [Point, Point] {
  const m = mid(enR, enL);
  // inter-canthal vector R→L; the midline direction is perpendicular to it, pointing down the face.
  const vx = enL.x - enR.x, vy = enL.y - enR.y;
  const len = Math.hypot(vx, vy) || 1;
  // rotate (vx,vy) by +90°: (-vy, vx). For an upright face (vx>0, vy≈0) this points +y (down).
  let dx = -vy / len, dy = vx / len;
  if (dy < 0) { dx = -dx; dy = -dy; }
  return [m, { x: m.x + dx, y: m.y + dy }];
}

/** Symmetric percentage difference |a-b| / mean(a,b) × 100. */
export function asymmetryPct(a: number, b: number): number {
  const m = (a + b) / 2;
  if (m === 0) return NaN;
  return (Math.abs(a - b) / m) * 100;
}

/** Minimal 2D similarity (Procrustes) transform mapping src → dst point sets. */
export interface Similarity { s: number; theta: number; tx: number; ty: number }

export function fitSimilarity(src: Point[], dst: Point[]): Similarity {
  if (src.length !== dst.length || src.length < 2) throw new Error("need ≥2 matched points");
  const n = src.length;
  const cs = src.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n }), { x: 0, y: 0 });
  const cd = dst.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n }), { x: 0, y: 0 });
  let a = 0, b = 0, ss = 0;
  for (let i = 0; i < n; i++) {
    const sx = src[i].x - cs.x, sy = src[i].y - cs.y;
    const dx = dst[i].x - cd.x, dy = dst[i].y - cd.y;
    a += sx * dx + sy * dy;
    b += sx * dy - sy * dx;
    ss += sx * sx + sy * sy;
  }
  const theta = Math.atan2(b, a);
  const s = Math.hypot(a, b) / ss;
  const c = Math.cos(theta), si = Math.sin(theta);
  return { s, theta, tx: cd.x - s * (c * cs.x - si * cs.y), ty: cd.y - s * (si * cs.x + c * cs.y) };
}

export function applySimilarity(t: Similarity, p: Point): Point {
  const c = Math.cos(t.theta), s = Math.sin(t.theta);
  return { x: t.s * (c * p.x - s * p.y) + t.tx, y: t.s * (s * p.x + c * p.y) + t.ty };
}

/**
 * Face-aligned axes from the endocanthions: `h` points toward the PATIENT's left,
 * `v` points down the face. Using these instead of image axes removes head roll.
 */
export function faceAxes(enR: Point, enL: Point): { h: Point; v: Point } {
  const dx = enL.x - enR.x, dy = enL.y - enR.y;
  const len = Math.hypot(dx, dy) || 1;
  const h = { x: dx / len, y: dy / len };
  let v = { x: -h.y, y: h.x };
  if (v.y < 0) v = { x: -v.x, y: -v.y };
  return { h, v };
}

/** Component of (b − a) along unit axis u. */
export const along = (a: Point, b: Point, u: Point) => (b.x - a.x) * u.x + (b.y - a.y) * u.y;
