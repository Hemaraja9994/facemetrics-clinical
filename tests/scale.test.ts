import { describe, it, expect } from "vitest";
import { customFromResults, evaluate, evaluateCustom, scaleCalibration, type PointMap } from "@/lib/measure/engine";
import { caliperScale, describeScale, IRIS_MM, irisScale, transferScale } from "@/lib/measure/scale";
import { isFarSide } from "@/lib/landmarks/catalog";
import { meshToLandmarks } from "@/lib/landmarks/fromMesh";
import { RHINOPLASTY_MEASUREMENTS } from "@/lib/modules/rhinoplasty";
import { findReferences } from "@/lib/reference/india";
import type { Landmark } from "@/lib/types";

const lm = (id: string, x: number, y: number, side: Landmark["side"] = "midline"): Landmark => ({
  id, name: id, abbreviation: id, side, view: "frontal", x, y, confidence: 0.9, visibility: "visible", source: "auto", modelVersion: "t", mappingVersion: "t",
});

/** A 478-point pixel mesh with irises 40 px and 44 px wide. */
function meshWithIris(a = 40, b = 44): [number, number][] {
  const m: [number, number][] = Array.from({ length: 478 }, () => [500, 500]);
  m[469] = [300 - a / 2, 400]; m[471] = [300 + a / 2, 400];
  m[474] = [700 - b / 2, 400]; m[476] = [700 + b / 2, 400];
  return m;
}

describe("iris scale", () => {
  it("uses the average iris width as 11.7 mm and marks it estimated", () => {
    const r = irisScale(meshWithIris())!;
    expect(r.cal.kind).toBe("scale_reference");
    if (r.cal.kind !== "scale_reference") return;
    expect(r.cal.mmPerPx).toBeCloseTo(IRIS_MM / 42, 6);
    expect(r.cal.estimated).toBe(true);
    expect(r.cal.method).toBe("iris");
    expect(r.disagreePct).toBeCloseTo((4 / 42) * 100, 3);
    // The stored segment has the average width, so the server re-derives the same mm/px.
    expect(Math.hypot(r.cal.p2.x - r.cal.p1.x, r.cal.p2.y - r.cal.p1.y)).toBeCloseTo(42, 6);
  });
  it("returns null for a mesh without iris points", () => {
    expect(irisScale(Array.from({ length: 468 }, () => [0, 0] as [number, number]))).toBeNull();
    expect(irisScale(null)).toBeNull();
  });
});

describe("estimated scale in measurements", () => {
  const pts: PointMap = { al_R: { x: 85, y: 125 }, al_L: { x: 115, y: 125 }, en_R: { x: 85, y: 80 }, en_L: { x: 115, y: 80 }, n: { x: 100, y: 80 }, sn: { x: 100, y: 130 } };
  it("flags mm from an iris scale as estimated, and not from a ruler", () => {
    const est = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts }, irisScale(meshWithIris(30, 30))!.cal);
    const w = est.find((r) => r.id === "nasal_width")!;
    expect(w.value).toBeCloseTo(30 * (IRIS_MM / 30), 6);
    expect(w.flags).toContain("estimated_scale");
    const exact = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts }, scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10));
    expect(exact.find((r) => r.id === "nasal_width")!.flags).not.toContain("estimated_scale");
  });
});

describe("caliper and transfer", () => {
  const front = [lm("en_R", 85, 80, "R"), lm("en_L", 115, 80, "L"), lm("n", 100, 80), lm("sn", 100, 130)];
  it("sets an exact scale from one caliper reading", () => {
    const c = caliperScale(front, "en", 33);
    expect(c.kind === "scale_reference" && c.mmPerPx).toBeCloseTo(33 / 30, 6);
    expect(c.kind === "scale_reference" && c.estimated).toBeFalsy();
    expect(() => caliperScale(front, "al", 30)).toThrow();
  });
  it("carries the frontal scale to another view through N–Sn", () => {
    const src = { cal: caliperScale(front, "en", 33), lms: front, label: "Frontal photo" };
    const lateral = [lm("n", 400, 200), lm("sn", 400, 300)];
    const t = transferScale(src, lateral)!;
    // N–Sn is 50 px × 1.1 mm/px = 55 mm on the frontal; 100 px on the lateral.
    expect(t.kind === "scale_reference" && t.mmPerPx).toBeCloseTo(0.55, 6);
    expect(t.kind === "scale_reference" && t.estimated).toBe(true);
    expect(t.kind === "scale_reference" && t.method).toBe("transfer");
    expect(transferScale(src, [lm("n", 1, 1)])).toBeNull();
    expect(describeScale(t)).toMatch(/carried/);
  });
});

describe("measuring tool", () => {
  it("measures two clicked points in mm and round-trips through saved results", () => {
    const cal = scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 50);
    const r = evaluateCustom([{ label: "Columella", p1: { x: 0, y: 0 }, p2: { x: 30, y: 40 } }], "basal", cal);
    expect(r[0].value).toBeCloseTo(25, 6);
    expect(r[0].name).toBe("Columella");
    expect(customFromResults(r)).toEqual([{ label: "Columella", p1: { x: 0, y: 0 }, p2: { x: 30, y: 40 } }]);
    const none = evaluateCustom([{ label: "", p1: { x: 0, y: 0 }, p2: { x: 3, y: 4 } }], "basal", { kind: "none" });
    expect(none[0].value).toBeNull();
    expect(none[0].flags).toContain("uncalibrated_mm_suppressed");
  });
});

describe("far side of oblique and lateral photos", () => {
  it("treats the side turned away from the camera as the far side", () => {
    expect(isFarSide("L", "right_oblique")).toBe(true);
    expect(isFarSide("R", "right_oblique")).toBe(false);
    expect(isFarSide("R", "left_lateral")).toBe(true);
    expect(isFarSide("L", "frontal")).toBe(false);
    expect(isFarSide("midline", "right_lateral")).toBe(false);
  });
  it("does not place far-side mesh points on an oblique photo", () => {
    const mesh = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    const out = meshToLandmarks(mesh, "right_oblique", 1000, 1000, undefined, 90);
    expect(out.length).toBeGreaterThan(0);
    expect(out.some((l) => l.side === "L")).toBe(false);
    expect(out.some((l) => l.side === "R")).toBe(true);
  });
});

describe("South Indian nasal references", () => {
  it("has full-text Lingayat values with SD for width, height and index", () => {
    for (const id of ["nasal_width", "nasal_length_frontal", "nasal_index_frontal"]) {
      const r = findReferences(id, "M").find((x) => x.population.includes("Lingayat"))!;
      expect(r.sd).toBeGreaterThan(0);
      expect(r.verified).toBe("full_text");
      expect(r.source.doi).toBe("10.4103/jomfp.jomfp_538_23");
    }
  });
});

describe("reference book values", () => {
  it("adds Ghaisas Indian values with book and page", async () => {
    const { findReferences, refValueText, rangePosition } = await import("../src/lib/reference/india");
    const ni = findReferences("nasal_index_frontal").find((r) => r.book?.startsWith("Ghaisas"));
    expect(ni?.mean).toBe(72.81);
    expect(ni?.sd).toBe(7.29);
    expect(ni?.book).toContain("p. 10");
    const nlM = findReferences("nasolabial_angle", "M").find((r) => r.book?.startsWith("Ghaisas"))!;
    expect(refValueText(nlM)).toBe("90–95°");
    expect(rangePosition(92, nlM)).toBe("within");
    expect(rangePosition(100, nlM)).toBe("above");
    const nlF = findReferences("nasolabial_angle", "F").find((r) => r.book?.startsWith("Ghaisas"))!;
    expect([nlF.low, nlF.high]).toEqual([100, 110]);
  });
  it("marks Daniel values as aesthetic ideals", async () => {
    const { findReferences, refValueText } = await import("../src/lib/reference/india");
    const f = findReferences("nasofacial_angle", "F").find((r) => r.book?.startsWith("Daniel"))!;
    expect(f.kind).toBe("ideal");
    expect(f.mean).toBe(34);
    const ai = findReferences("alar_intercanthal_ratio").find((r) => r.book?.startsWith("Daniel"))!;
    expect(refValueText(ai)).toBe("≤ 1");
  });
});

describe("master table values", () => {
  it("adds Kerala cohort means by sex and labels the table section", () => {
    const nla = findReferences("nasolabial_angle", "F").filter((r) => r.book?.startsWith("Kerala"));
    expect(nla).toHaveLength(1);
    expect(nla[0].mean).toBe(84.1);
    expect(nla[0].sd).toBe(8.3);
    expect(nla[0].book).toContain("§2");
    expect(findReferences("lip_width", "M").find((r) => r.book?.startsWith("Kerala"))?.mean).toBe(55.6);
  });
  it("carries the confirmed paper references", () => {
    expect(findReferences("nasolabial_angle", "M").find((r) => r.book?.startsWith("Kerala"))?.source.doi).toBe("10.1055/s-0043-1761596");
    const zm = findReferences("nasofrontal_angle", "M").find((r) => r.book?.startsWith("Zojaji"));
    expect(zm?.source.doi).toBe("10.1177/2292550319826097");
    expect(zm?.low).toBe(120);
  });
  it("adds commonly cited ranges as aesthetic references", async () => {
    const { refValueText, rangePosition } = await import("../src/lib/reference/india");
    const goode = findReferences("goode_ratio").find((r) => r.book?.includes("master table"));
    expect(goode && refValueText(goode)).toBe("0.55–0.6");
    expect(goode?.kind).toBe("ideal");
    expect(goode && rangePosition(0.58, goode)).toBe("within");
    expect(findReferences("nasomental_angle").length).toBeGreaterThan(0);
  });
});
