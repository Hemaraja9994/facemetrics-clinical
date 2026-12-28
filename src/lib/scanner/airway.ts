import type { Point } from "@/lib/types";
import { angleBetweenLines, dist } from "@/lib/measure/geometry";

export interface NostrilContour {
  side: "R" | "L";
  points: Point[];
}

export interface AirwayMetrics {
  leftArea: number;
  rightArea: number;
  /** Smaller airway as a percentage of the larger (100 = equal). */
  airwayAreaRatioPct: number;
  columellarDeviationDeg: number;
  /** 100 = perfect left/right match of area and width. */
  nostrilSymmetryIndex: number;
  narrowed: "R" | "L" | "none";
}

/** Shoelace area of a closed polygon, in square pixels. */
export function polygonArea(points: Point[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function polygonWidth(points: Point[]): number {
  if (!points.length) return 0;
  const xs = points.map((p) => p.x);
  return Math.max(...xs) - Math.min(...xs);
}

/**
 * Left vs right airway comparison from basal nostril outlines.
 * Columellar deviation is the angle between the columella axis and the
 * inter-alar / facial vertical.
 */
export function airwayMetrics(
  right: Point[],
  left: Point[],
  columellaTop: Point,
  columellaBase: Point,
  facialUp: Point = { x: 0, y: -1 },
): AirwayMetrics {
  const rightArea = polygonArea(right);
  const leftArea = polygonArea(left);
  const maxA = Math.max(leftArea, rightArea) || 1;
  const minA = Math.min(leftArea, rightArea);
  const airwayAreaRatioPct = (minA / maxA) * 100;
  const vertical = { x: columellaBase.x + facialUp.x, y: columellaBase.y + facialUp.y };
  const columellarDeviationDeg = angleBetweenLines(columellaBase, columellaTop, columellaBase, vertical);
  const areaAsym = Math.abs(leftArea - rightArea) / ((leftArea + rightArea) / 2 || 1);
  const widthAsym = Math.abs(polygonWidth(left) - polygonWidth(right)) / ((polygonWidth(left) + polygonWidth(right)) / 2 || 1);
  const nostrilSymmetryIndex = Math.max(0, 100 - ((areaAsym + widthAsym) / 2) * 100);
  let narrowed: AirwayMetrics["narrowed"] = "none";
  if (Math.abs(leftArea - rightArea) / maxA > 0.08) narrowed = leftArea < rightArea ? "L" : "R";
  return { leftArea, rightArea, airwayAreaRatioPct, columellarDeviationDeg, nostrilSymmetryIndex, narrowed };
}

/** Default elliptical nostril outlines around a basal demo or guided tracing. */
export function ellipseContour(cx: number, cy: number, rx: number, ry: number, n = 24): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
  }
  return pts;
}

export function contourLength(points: Point[]): number {
  let len = 0;
  for (let i = 0; i < points.length; i++) len += dist(points[i], points[(i + 1) % points.length]);
  return len;
}
