import type { Point } from "@/lib/types";

/**
 * The printed FaceMetrics calibration card.
 * Three bullseye markers sit at the corners of an L: the corner at (0,0), one 50 mm to the right
 * and one 30 mm below. Each marker is a black ring (radius 4–6 mm) around a white ring (2–4 mm)
 * and a black centre dot (radius 2 mm).
 */
export const CARD = {
  edgeXMm: 50,
  edgeYMm: 30,
  outerRadiusMm: 6,
  ringInnerRadiusMm: 4,
  dotRadiusMm: 2,
  version: "FM-CAL-1",
} as const;

export interface CardDetection {
  /** Marker centres in image pixels: the corner, the 50 mm marker and the 30 mm marker. */
  corner: Point;
  xMarker: Point;
  yMarker: Point;
  /** Millimetres per pixel along each printed edge, and their mean. */
  mmPerPxX: number;
  mmPerPxY: number;
  mmPerPx: number;
  /** How far the two edges disagree, in percent. Above 5% the card is tilted away from the camera. */
  tiltPct: number;
  tilted: boolean;
}

/** Luminance of RGBA pixels, as a grey image. */
export function toGrey(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Uint8Array {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return g;
}

/** Otsu's threshold for a grey image. */
export function otsu(grey: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of grey) hist[v]++;
  const total = grey.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}

interface Blob { cx: number; cy: number; area: number; minX: number; maxX: number; minY: number; maxY: number }

/** Dark connected regions (4-connected) of a binary mask. */
function components(mask: Uint8Array, w: number, h: number, minArea: number): Blob[] {
  const label = new Int32Array(w * h);
  const out: Blob[] = [];
  const stack: number[] = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let area = 0, sx = 0, sy = 0, minX = w, maxX = 0, minY = h, maxY = 0;
    label[start] = next; stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w, y = (p - x) / w;
      area++; sx += x; sy += y;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = next; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = next; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = next; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = next; stack.push(p + w); }
    }
    if (area >= minArea) out.push({ cx: sx / area, cy: sy / area, area, minX, maxX, minY, maxY });
  }
  return out;
}

interface Marker { c: Point; diameter: number }

/** Finds bullseye markers: a dark ring with a dark dot at its centre, about a third of its width. */
export function findMarkers(grey: Uint8Array, w: number, h: number, t = otsu(grey)): Marker[] {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < grey.length; i++) mask[i] = grey[i] <= t ? 1 : 0;
  const blobs = components(mask, w, h, 6);
  const dots = blobs.filter((b) => {
    const bw = b.maxX - b.minX + 1, bh = b.maxY - b.minY + 1;
    const fill = b.area / (bw * bh);
    return bw >= 2 && Math.abs(bw - bh) <= Math.max(2, 0.3 * bw) && fill > 0.6;
  });
  const out: Marker[] = [];
  for (const r of blobs) {
    const rw = r.maxX - r.minX + 1, rh = r.maxY - r.minY + 1;
    if (rw < 9 || Math.abs(rw - rh) > Math.max(3, 0.35 * rw)) continue;
    const fill = r.area / (rw * rh);
    if (fill < 0.25 || fill > 0.65) continue; // a ring, not a filled disc
    const dia = (rw + rh) / 2;
    const dot = dots.find((d) => {
      const dw = (d.maxX - d.minX + 1 + d.maxY - d.minY + 1) / 2;
      const ratio = dia / dw;
      return ratio > 2.2 && ratio < 4.2 && Math.hypot(d.cx - r.cx, d.cy - r.cy) < 0.12 * dia;
    });
    if (dot) out.push({ c: { x: (r.cx + dot.cx) / 2, y: (r.cy + dot.cy) / 2 }, diameter: dia });
  }
  return out;
}

/** Picks the three markers that form the card's right-angled L and works out the scale. */
export function solveCard(markers: Marker[]): CardDetection | null {
  let best: { score: number; d: CardDetection } | null = null;
  const want = CARD.edgeXMm / CARD.edgeYMm;
  for (const o of markers) for (const a of markers) for (const b of markers) {
    if (o === a || o === b || a === b) continue;
    const ax = a.c.x - o.c.x, ay = a.c.y - o.c.y, bx = b.c.x - o.c.x, by = b.c.y - o.c.y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la <= lb) continue; // a is the 50 mm edge
    const cos = (ax * bx + ay * by) / (la * lb);
    if (Math.abs(cos) > 0.17) continue; // within about 10° of square
    const ratio = la / lb;
    if (Math.abs(ratio - want) / want > 0.15) continue;
    // Marker size must agree with spacing: 50 mm edge is about 4.2 marker widths.
    const dia = (o.diameter + a.diameter + b.diameter) / 3;
    const sizeRatio = la / dia / (CARD.edgeXMm / (2 * CARD.outerRadiusMm));
    if (sizeRatio < 0.75 || sizeRatio > 1.3) continue;
    const mmPerPxX = CARD.edgeXMm / la, mmPerPxY = CARD.edgeYMm / lb;
    const mmPerPx = (mmPerPxX + mmPerPxY) / 2;
    const tiltPct = (Math.abs(mmPerPxX - mmPerPxY) / mmPerPx) * 100;
    const score = Math.abs(cos) + Math.abs(ratio - want) / want + Math.abs(sizeRatio - 1);
    if (!best || score < best.score) best = { score, d: { corner: o.c, xMarker: a.c, yMarker: b.c, mmPerPxX, mmPerPxY, mmPerPx, tiltPct, tilted: tiltPct > 5 } };
  }
  return best?.d ?? null;
}

/**
 * Looks for the calibration card in an RGBA image. Large photos are scanned at a reduced size and the
 * marker centres scaled back, so a 24-megapixel DSLR photo takes well under a second.
 */
export function detectCard(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, maxSide = 1600): CardDetection | null {
  const s = Math.min(1, maxSide / Math.max(w, h));
  let grey: Uint8Array, gw = w, gh = h;
  if (s < 1) {
    gw = Math.round(w * s); gh = Math.round(h * s);
    grey = new Uint8Array(gw * gh);
    const full = toGrey(rgba, w, h);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) grey[y * gw + x] = full[Math.min(h - 1, Math.floor(y / s)) * w + Math.min(w - 1, Math.floor(x / s))];
  } else grey = toGrey(rgba, w, h);
  // Otsu's threshold first; fixed ones as a fallback for photos where the face dominates the histogram.
  let d: CardDetection | null = null;
  for (const t of [otsu(grey), 90, 130, 170]) { d = solveCard(findMarkers(grey, gw, gh, t)); if (d) break; }
  if (!d || s === 1) return d;
  const up = (p: Point) => ({ x: p.x / s, y: p.y / s });
  return { ...d, corner: up(d.corner), xMarker: up(d.xMarker), yMarker: up(d.yMarker), mmPerPxX: d.mmPerPxX * s, mmPerPxY: d.mmPerPxY * s, mmPerPx: d.mmPerPx * s };
}
