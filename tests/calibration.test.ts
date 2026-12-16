import { describe, it, expect } from "vitest";
import { evaluate, scaleCalibration, type PointMap } from "@/lib/measure/engine";
import { MODULES, MODULE_BY_ID } from "@/lib/modules/registry";
import { LANDMARKS } from "@/lib/landmarks/catalog";
import type { ViewId } from "@/lib/types";

/** A plausible point for every catalogued landmark, so every formula can run. */
function fullFace(): PointMap {
  const p: PointMap = {};
  LANDMARKS.forEach((l, i) => {
    const sx = l.side === "R" ? -1 : l.side === "L" ? 1 : 0;
    p[l.id] = { x: 500 + sx * (40 + (i % 7) * 12), y: 200 + i * 9 };
  });
  return p;
}
const VIEWS: ViewId[] = ["frontal", "frontal_smile", "right_lateral", "left_lateral", "right_oblique", "left_oblique", "basal"];

describe("no absolute millimetres from an uncalibrated photograph", () => {
  for (const m of MODULES) {
    it(`${m.name}: every mm measurement is suppressed without calibration`, () => {
      for (const view of VIEWS) {
        const rs = evaluate(m.measurements, { view, pts: fullFace() }, { kind: "none" });
        for (const r of rs.filter((x) => x.unit === "mm")) {
          expect(r.value, `${r.id} @ ${view}`).toBeNull();
          expect(r.calibration).toBe("none");
          if (!r.flags.includes("not_computable") && !r.flags.some((f) => f.startsWith("missing_landmark"))) expect(r.flags).toContain("uncalibrated_mm_suppressed");
        }
      }
    });
  }
  it("the same measurements become mm once a scale reference exists", () => {
    const cal = scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
    const rs = evaluate(MODULE_BY_ID.lip.measurements, { view: "frontal", pts: fullFace() }, cal);
    const mm = rs.filter((r) => r.unit === "mm");
    expect(mm.length).toBeGreaterThan(0);
    expect(mm.every((r) => r.value !== null && r.calibration !== "none")).toBe(true);
  });
});

describe("lip widths", () => {
  const p: PointMap = { ch_R: { x: 100, y: 300 }, ch_L: { x: 150, y: 300 }, en_R: { x: 105, y: 100 }, en_L: { x: 135, y: 100 } };
  it("lip width = Ch_R–Ch_L, mm only with calibration", () => {
    const un = evaluate(MODULE_BY_ID.lip.measurements, { view: "frontal", pts: p }, { kind: "none" }).find((r) => r.id === "lip_width")!;
    expect(un.value).toBeNull();
    const cal = scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
    const c = evaluate(MODULE_BY_ID.lip.measurements, { view: "frontal", pts: p }, cal).find((r) => r.id === "lip_width")!;
    expect(c.value).toBeCloseTo(5, 6);
  });
});
