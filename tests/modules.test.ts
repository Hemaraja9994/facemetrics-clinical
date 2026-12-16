import { describe, it, expect } from "vitest";
import { evaluate, scaleCalibration, type PointMap } from "@/lib/measure/engine";
import { MODULES, MODULE_BY_ID } from "@/lib/modules/registry";
import { LANDMARK_BY_ID } from "@/lib/landmarks/catalog";
import { jawMirrorAsymmetry } from "@/lib/modules/faceneck";

const get = (rs: ReturnType<typeof evaluate>, id: string) => rs.find((r) => r.id === id)!;
const cal = scaleCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10); // 0.1 mm/px

describe("module registry integrity", () => {
  it("every measurement endpoint is a catalogued landmark and ids are unique", () => {
    const ids = new Set<string>();
    for (const m of MODULES) for (const d of m.measurements) {
      expect(ids.has(d.id), d.id).toBe(false); ids.add(d.id);
      for (const v of d.views) {
        const eps = typeof d.endpoints === "function" ? d.endpoints(v) : d.endpoints;
        for (const e of eps) expect(LANDMARK_BY_ID[e], `${d.id} → ${e}`).toBeDefined();
      }
    }
  });
  it("all five modules are active", () => expect(MODULES.every((m) => m.status === "active")).toBe(true));
});

describe("blepharoplasty & brow", () => {
  // level eyes, pupils at y=100, lids 10 px above/ 8 px below, limbus 6 px below centre
  const p: PointMap = {
    en_R: { x: 80, y: 100 }, en_L: { x: 120, y: 100 }, ex_R: { x: 40, y: 98 }, ex_L: { x: 160, y: 98 },
    pupil_R: { x: 60, y: 100 }, pupil_L: { x: 140, y: 100 }, ulm_R: { x: 60, y: 90 }, ulm_L: { x: 140, y: 92 },
    llm_R: { x: 60, y: 108 }, llm_L: { x: 140, y: 108 }, il_R: { x: 60, y: 106 }, il_L: { x: 140, y: 110 },
    crease_R: { x: 60, y: 80 }, crease_L: { x: 140, y: 80 },
    brm_R: { x: 80, y: 70 }, brc_R: { x: 60, y: 65 }, brl_R: { x: 40, y: 70 }, brm_L: { x: 120, y: 70 }, brc_L: { x: 140, y: 60 }, brl_L: { x: 160, y: 70 },
  };
  const rs = evaluate(MODULE_BY_ID.blepharoplasty_brow.measurements, { view: "frontal", pts: p }, cal);
  it("MRD1 and MRD2 in mm when calibrated", () => {
    expect(get(rs, "mrd1_R").value).toBeCloseTo(1.0, 8);
    expect(get(rs, "mrd1_L").value).toBeCloseTo(0.8, 8);
    expect(get(rs, "mrd2_R").value).toBeCloseTo(0.8, 8);
  });
  it("scleral show: positive only when the lid is below the limbus", () => {
    expect(get(rs, "scleral_show_R").value).toBeCloseTo(0.2, 8);
    expect(get(rs, "scleral_show_L").value).toBeCloseTo(-0.2, 8);
  });
  it("lid crease height and positive canthal tilt", () => {
    expect(get(rs, "crease_R").value).toBeCloseTo(1.0, 8);
    expect(get(rs, "canthal_tilt_R").value).toBeGreaterThan(0);
  });
  it("brow asymmetry", () => {
    expect(get(rs, "brow_c_asym").value).toBeCloseTo((5 / 37.5) * 100, 6);
    expect(get(rs, "brow_m_asym").value).toBeCloseTo(0, 8);
  });
  it("MRD is flagged for the corneal reflex protocol", () => expect(get(rs, "mrd1_R").flags).toContain("corneal_reflex_protocol_required"));
});

describe("lip", () => {
  const f: PointMap = {
    en_R: { x: 80, y: 100 }, en_L: { x: 120, y: 100 }, ch_R: { x: 75, y: 200 }, ch_L: { x: 125, y: 204 },
    ls: { x: 100, y: 190 }, sto: { x: 100, y: 200 }, li: { x: 100, y: 215 }, cph_R: { x: 92, y: 188 }, cph_L: { x: 108, y: 188 }, sn: { x: 100, y: 170 }, me: { x: 100, y: 260 },
  };
  const rs = evaluate(MODULE_BY_ID.lip.measurements, { view: "frontal", pts: f }, { kind: "none" });
  it("upper:lower vermilion ratio", () => expect(get(rs, "upper_lower_ratio").value).toBeCloseTo(10 / 15, 8));
  it("commissure vertical offset + = left lower", () => expect(get(rs, "commissure_vertical").normalised!.value).toBeCloseTo(4 / Math.hypot(50, 4), 8));
  it("E-line sign: lip behind the line is negative", () => {
    const lat: PointMap = { prn: { x: 200, y: 100 }, pg: { x: 180, y: 200 }, sn: { x: 180, y: 115 }, ls: { x: 185, y: 140 }, li: { x: 195, y: 165 } };
    const r = evaluate(MODULE_BY_ID.lip.measurements, { view: "right_lateral", pts: lat }, { kind: "none" });
    expect(get(r, "upper_lip_eline").normalised!.value).toBeLessThan(0);
    expect(get(r, "lower_lip_eline").normalised!.value).toBeGreaterThan(0);
  });
});

describe("face & neck", () => {
  const sym: PointMap = {
    en_R: { x: 80, y: 100 }, en_L: { x: 120, y: 100 }, go_R: { x: 40, y: 220 }, go_L: { x: 160, y: 220 },
    jaw1_R: { x: 50, y: 240 }, jaw1_L: { x: 150, y: 240 }, jaw2_R: { x: 65, y: 255 }, jaw2_L: { x: 135, y: 255 }, jaw3_R: { x: 85, y: 265 }, jaw3_L: { x: 115, y: 265 }, me: { x: 100, y: 270 },
  };
  it("mirror-symmetric jaw → 0", () => expect(jawMirrorAsymmetry(sym)).toBeCloseTo(0, 10));
  it("displaced left jaw → positive", () => expect(jawMirrorAsymmetry({ ...sym, jaw2_L: { x: 140, y: 262 } })).toBeGreaterThan(0.01));
  it("cervicomental angle", () => {
    const r = evaluate(MODULE_BY_ID.face_neck_lift.measurements, { view: "right_lateral", pts: { smt: { x: 200, y: 300 }, cs: { x: 150, y: 300 }, nk: { x: 150, y: 400 } } }, { kind: "none" });
    expect(get(r, "cervicomental_angle").value).toBeCloseTo(90, 8);
  });
});

describe("otoplasty", () => {
  const f: PointMap = { en_R: { x: 80, y: 100 }, en_L: { x: 120, y: 100 } };
  for (const [s, d] of [["R", 20], ["L", 25]] as const) for (const lv of ["up", "mid", "low"]) {
    f[`hx_${lv}_${s}`] = { x: 0, y: 0 }; f[`hd_${lv}_${s}`] = { x: d, y: 0 };
  }
  const rs = evaluate(MODULE_BY_ID.otoplasty.measurements, { view: "frontal", pts: f }, { kind: "none" });
  it("helix-to-head R–L difference", () => expect(get(rs, "helix_head_mid_asym").value).toBeCloseTo((5 / 22.5) * 100, 8));
  it("helix-to-head mm suppressed without calibration", () => expect(get(rs, "helix_head_up_R").value).toBeNull());
  it("auricular index on the matching lateral view only", () => {
    const r = evaluate(MODULE_BY_ID.otoplasty.measurements, { view: "right_lateral", pts: { sa_R: { x: 0, y: 0 }, lob_R: { x: 0, y: 60 }, pra_R: { x: 0, y: 30 }, pa_R: { x: 33, y: 30 } } }, { kind: "none" });
    expect(get(r, "aur_index_R").value).toBeCloseTo(55, 8);
    expect(r.find((x) => x.id === "aur_index_L")).toBeUndefined();
  });
});
