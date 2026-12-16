import { describe, it, expect } from "vitest";
import { angleAt, angleBetweenLines, asymmetryPct, dist, fitSimilarity, applySimilarity, frontalMidline, signedDistToLine } from "@/lib/measure/geometry";

describe("geometry", () => {
  it("distance 3-4-5", () => expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5));
  it("right angle at vertex", () => expect(angleAt({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90, 10));
  it("straight line is 180°", () => expect(angleAt({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(180, 10));
  it("120° angle", () => {
    const a = { x: Math.cos((120 * Math.PI) / 180), y: Math.sin((120 * Math.PI) / 180) };
    expect(angleAt(a, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(120, 8);
  });
  it("degenerate angle is NaN", () => expect(angleAt({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeNaN());
  it("angle between parallel lines = 0", () =>
    expect(angleBetweenLines({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 9 })).toBeCloseTo(0, 10));
  it("signed distance to a vertical line", () => {
    expect(signedDistToLine({ x: 2, y: 5 }, { x: 0, y: 0 }, { x: 0, y: 10 })).toBeCloseTo(2, 10);
    expect(signedDistToLine({ x: -2, y: 5 }, { x: 0, y: 0 }, { x: 0, y: 10 })).toBeCloseTo(-2, 10);
  });
  it("asymmetry percent", () => expect(asymmetryPct(10, 12)).toBeCloseTo((2 / 11) * 100, 10));
  it("midline of level canthi is vertical and points down", () => {
    const [a, b] = frontalMidline({ x: 40, y: 50 }, { x: 60, y: 50 });
    expect(a).toEqual({ x: 50, y: 50 });
    expect(b.x).toBeCloseTo(50, 10);
    expect(b.y).toBeGreaterThan(50);
  });
  it("similarity fit recovers scale, rotation, translation", () => {
    const src = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 7, y: 3 }];
    const t0 = { s: 1.5, theta: 0.3, tx: 4, ty: -2 };
    const dst = src.map((p) => applySimilarity(t0, p));
    const t = fitSimilarity(src, dst);
    expect(t.s).toBeCloseTo(1.5, 8);
    expect(t.theta).toBeCloseTo(0.3, 8);
    expect(t.tx).toBeCloseTo(4, 8);
    expect(t.ty).toBeCloseTo(-2, 8);
  });
});
