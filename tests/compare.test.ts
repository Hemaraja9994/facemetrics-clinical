import { describe, it, expect } from "vitest";
import { colourChange, landmarkDisplacements, measurementDeltas, registerLandmarks, rgbToLab } from "@/lib/compare/change";
import { applySimilarity } from "@/lib/measure/geometry";
import type { Landmark, MeasurementResult } from "@/lib/types";

const L = (id: string, x: number, y: number): Landmark => ({ id, name: id, abbreviation: id, side: "midline", view: "frontal", x, y, confidence: 0.9, visibility: "visible", source: "auto", modelVersion: "t", mappingVersion: "t" });
const base = [L("en_R", 85, 80), L("en_L", 115, 80), L("ex_R", 55, 80), L("ex_L", 145, 80), L("g", 100, 60), L("n", 100, 80), L("prn", 100, 125)];

describe("serial comparison", () => {
  it("registration removes camera scale/rotation and isolates real change", () => {
    const t = { s: 0.8, theta: 0.1, tx: 30, ty: -12 };
    // follow-up: same face, different framing, and the tip moved 3 px to the patient's left
    const follow = base.map((l) => {
      const moved = l.id === "prn" ? { ...l, x: l.x + 3 } : l;
      const p = applySimilarity(t, moved);
      return { ...l, x: p.x, y: p.y };
    });
    const reg = registerLandmarks(base, follow)!;
    expect(reg.acceptable).toBe(true);
    expect(reg.residualNorm).toBeLessThan(1e-6);
    const d = landmarkDisplacements(base, follow, reg);
    expect(d.find((x) => x.id === "prn")!.dxNorm).toBeCloseTo(3 / 30, 6);
    expect(d.find((x) => x.id === "en_R")!.magnitudeNorm).toBeCloseTo(0, 6);
  });
  it("returns null with too few stable points", () => expect(registerLandmarks(base.slice(0, 2), base.slice(0, 2))).toBeNull());

  it("percentage change only for ratio-scale measures", () => {
    const m = (id: string, kind: MeasurementResult["kind"], value: number): MeasurementResult => ({ id, name: id, kind, view: "frontal", side: "midline", endpoints: [], formula: "", value, unit: kind === "angle" ? "deg" : "ratio", calibration: "none", confidence: 1, flags: [], protocolVersion: "t" });
    const d = measurementDeltas([m("r", "ratio", 1), m("a", "angle", 100)], [m("r", "ratio", 1.1), m("a", "angle", 110)]);
    expect(d[0].pctChange).toBeCloseTo(10, 8);
    expect(d[1].absChange).toBeCloseTo(10, 8);
    expect(d[1].pctChange).toBeNull();
  });
});

describe("colour change", () => {
  it("white is L*=100, a*=b*=0", () => {
    const [Lv, a, b] = rgbToLab(255, 255, 255);
    expect(Lv).toBeCloseTo(100, 1); expect(a).toBeCloseTo(0, 1); expect(b).toBeCloseTo(0, 1);
  });
  it("a redder patch shows positive Δa* after removing the median global shift", () => {
    const n = 4, A = new Uint8ClampedArray(n * 4), B = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { A.set([180, 140, 120, 255], i * 4); B.set(i === 0 ? [210, 120, 115, 255] : [180, 140, 120, 255], i * 4); }
    const r = colourChange(A, B, n);
    expect(r.deltaA[0]).toBeGreaterThan(5);
    expect(Math.abs(r.deltaA[1])).toBeLessThan(0.5);
  });
});
