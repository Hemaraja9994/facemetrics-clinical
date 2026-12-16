import { describe, it, expect } from "vitest";
import { evaluate, scaleCalibration, type PointMap } from "@/lib/measure/engine";
import { RHINOPLASTY_MEASUREMENTS } from "@/lib/modules/rhinoplasty";

const get = (rs: ReturnType<typeof evaluate>, id: string) => rs.find((r) => r.id === id)!;

/** A synthetic, perfectly symmetric frontal face (pixels). Patient's right = image left. */
const frontal: PointMap = {
  tr: { x: 100, y: 0 }, g: { x: 100, y: 60 }, n: { x: 100, y: 80 }, rhi: { x: 100, y: 100 },
  prn: { x: 100, y: 125 }, sn: { x: 100, y: 130 }, sto: { x: 100, y: 150 }, me: { x: 100, y: 190 },
  en_R: { x: 85, y: 80 }, en_L: { x: 115, y: 80 }, ex_R: { x: 55, y: 80 }, ex_L: { x: 145, y: 80 },
  al_R: { x: 85, y: 125 }, al_L: { x: 115, y: 125 }, sbal_R: { x: 90, y: 130 }, sbal_L: { x: 110, y: 130 },
  ch_R: { x: 75, y: 150 }, ch_L: { x: 125, y: 150 }, zy_R: { x: 30, y: 100 }, zy_L: { x: 170, y: 100 },
};

describe("rhinoplasty – frontal", () => {
  const rs = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: frontal }, { kind: "none" });

  it("alar/intercanthal ratio", () => expect(get(rs, "alar_intercanthal_ratio").value).toBeCloseTo(1, 10));
  it("nasal/mouth ratio", () => expect(get(rs, "nasal_mouth_ratio").value).toBeCloseTo(30 / 50, 10));
  it("alar flare", () => expect(get(rs, "alar_flare_ratio").value).toBeCloseTo(30 / 20, 10));
  it("symmetric face → zero deviation and asymmetry", () => {
    expect(get(rs, "nasal_axis_deviation").value).toBeCloseTo(0, 8);
    expect(get(rs, "alar_asymmetry").value).toBeCloseTo(0, 8);
  });
  it("facial thirds sum to 100%", () => {
    const s = ["third_upper", "third_middle", "third_lower"].reduce((a, id) => a + (get(rs, id).value ?? 0), 0);
    expect(s).toBeCloseTo(100, 8);
  });

  it("NEVER reports millimetres without calibration", () => {
    const w = get(rs, "nasal_width");
    expect(w.unit).toBe("mm");
    expect(w.value).toBeNull();
    expect(w.flags).toContain("uncalibrated_mm_suppressed");
    expect(w.normalised?.value).toBeCloseTo(1, 10); // normalised by intercanthal distance
    expect(w.calibration).toBe("none");
  });

  it("reports millimetres once a scale reference is set", () => {
    const cal = scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 50); // 0.5 mm/px
    const r = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: frontal }, cal);
    expect(get(r, "nasal_width").value).toBeCloseTo(15, 10);
    expect(get(r, "nasal_width").calibration).toBe("scale_reference");
  });

  it("tip deviation sign: + toward patient's LEFT (image right in un-mirrored photo)", () => {
    const shifted = { ...frontal, prn: { x: 106, y: 125 } };
    const r = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: shifted }, { kind: "none" });
    expect(get(r, "tip_midline_offset").normalised!.value).toBeCloseTo(6 / 30, 8);
  });

  it("side convention follows the landmarks, so a mirrored image keeps the sign", () => {
    const mirror = (p: PointMap) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { x: 200 - v.x, y: v.y }]));
    const shifted = mirror({ ...frontal, prn: { x: 106, y: 125 } });
    const r = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: shifted }, { kind: "none" });
    expect(get(r, "tip_midline_offset").normalised!.value).toBeCloseTo(6 / 30, 8);
  });

  it("flags low-confidence landmarks", () => {
    const low = { ...frontal, al_R: { ...frontal.al_R, confidence: 0.3 } };
    const r = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: low }, { kind: "none" });
    expect(get(r, "alar_intercanthal_ratio").flags).toContain("low_confidence_landmark:al_R");
    expect(get(r, "alar_intercanthal_ratio").confidence).toBe(0.3);
  });

  it("reports missing landmarks rather than guessing", () => {
    const { al_L: _omit, ...rest } = frontal;
    void _omit;
    const r = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "frontal", pts: rest }, { kind: "none" });
    expect(get(r, "nasal_mouth_ratio").value).toBeNull();
    expect(get(r, "nasal_mouth_ratio").flags).toContain("missing_landmark:al_L");
  });
});

describe("rhinoplasty – lateral", () => {
  // Right profile facing image-right. Angles built from known geometry.
  const deg = Math.PI / 180;
  const n = { x: 100, y: 100 };
  const g = { x: 100 + 20 * Math.cos(-100 * deg), y: 100 + 20 * Math.sin(-100 * deg) }; // up and slightly back
  // nasal dorsum leaving N at an angle so ∠G–N–Prn = 130°
  const dorsumDir = -100 + 130; // degrees from +x, measured clockwise in image coords
  const prn = { x: n.x + 50 * Math.cos(dorsumDir * deg), y: n.y + 50 * Math.sin(dorsumDir * deg) };
  const sn = { x: prn.x - 12, y: prn.y + 8 };
  const cm = { x: sn.x + 10 * Math.cos(-20 * deg), y: sn.y + 10 * Math.sin(-20 * deg) };
  const ls = { x: sn.x + 15 * Math.cos(85 * deg), y: sn.y + 15 * Math.sin(85 * deg) };
  const pts: PointMap = { g, n, prn, sn, cm, ls, pg: { x: 105, y: 230 }, ac_R: { x: prn.x - 30, y: prn.y } };
  const rs = evaluate(RHINOPLASTY_MEASUREMENTS, { view: "right_lateral", pts }, { kind: "none" });

  it("nasofrontal angle", () => expect(get(rs, "nasofrontal_angle").value).toBeCloseTo(130, 6));
  it("nasolabial angle", () => expect(get(rs, "nasolabial_angle").value).toBeCloseTo(105, 6));
  it("Goode ratio is a unitless ratio between 0 and 1", () => {
    const v = get(rs, "goode_ratio").value!;
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });
  it("tip rotation is flagged as head-position dependent", () =>
    expect(get(rs, "tip_rotation_horizontal").flags).toContain("requires_natural_head_position_or_FH_level"));
  it("frontal measures are not produced on a lateral view", () => expect(rs.find((r) => r.id === "nasal_width")).toBeUndefined());
});
