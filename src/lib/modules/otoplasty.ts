import type { ViewId } from "../types";
import type { MeasurementDef } from "../measure/engine";
import { asymmetryPct, dist } from "../measure/geometry";

/** Otoplasty (Measurement Guide §1). All ear points are clinician-placed. */
const latOf = (s: "R" | "L"): ViewId[] => [s === "R" ? "right_lateral" : "left_lateral"];
const LV = ["up", "mid", "low"] as const;
const LVN = { up: "upper", mid: "middle", low: "lower" } as const;

export const OTOPLASTY_MEASUREMENTS: MeasurementDef[] = [
  ...(["R", "L"] as const).flatMap((s): MeasurementDef[] => [
    { id: `aur_height_${s}`, name: `Auricular height ${s}`, kind: "distance", views: latOf(s), side: s, endpoints: [`sa_${s}`, `lob_${s}`], formula: "Sa → Lob (maximum height)", compute: (p) => dist(p[`sa_${s}`], p[`lob_${s}`]), normaliser: ["n", "me", "N–Me facial height"] },
    { id: `aur_width_${s}`, name: `Auricular width ${s}`, kind: "distance", views: latOf(s), side: s, endpoints: [`pra_${s}`, `pa_${s}`], formula: "Pra → Pa", compute: (p) => dist(p[`pra_${s}`], p[`pa_${s}`]), normaliser: ["n", "me", "N–Me facial height"] },
    { id: `aur_index_${s}`, name: `Auricular index ${s} (width/height)`, kind: "index", unit: "%", views: latOf(s), side: s, endpoints: [`sa_${s}`, `lob_${s}`, `pra_${s}`, `pa_${s}`], formula: "(Pra–Pa)/(Sa–Lob) × 100",
      compute: (p) => (100 * dist(p[`pra_${s}`], p[`pa_${s}`])) / dist(p[`sa_${s}`], p[`lob_${s}`]) },
    ...LV.map((lv): MeasurementDef => ({
      id: `helix_head_${lv}_${s}`, name: `Helix-to-head distance, ${LVN[lv]} third ${s}`, kind: "distance", views: ["frontal"], side: s,
      endpoints: [`hx_${lv}_${s}`, `hd_${lv}_${s}`], formula: "helical rim → adjacent head surface (frontal)", compute: (p) => dist(p[`hx_${lv}_${s}`], p[`hd_${lv}_${s}`]),
      normaliser: ["en_R", "en_L", "intercanthal distance"], staticFlags: ["2D_projection_prominence_best_with_calibrated_3D"] })),
  ]),
  ...LV.map((lv): MeasurementDef => ({
    id: `helix_head_${lv}_asym`, name: `Helix-to-head R–L difference, ${LVN[lv]} third`, kind: "index", unit: "%", views: ["frontal"], side: "bilateral",
    endpoints: [`hx_${lv}_R`, `hd_${lv}_R`, `hx_${lv}_L`, `hd_${lv}_L`], formula: "|R − L| / mean × 100 (natural asymmetry exists)",
    compute: (p) => asymmetryPct(dist(p[`hx_${lv}_R`], p[`hd_${lv}_R`]), dist(p[`hx_${lv}_L`], p[`hd_${lv}_L`])) })),
];
