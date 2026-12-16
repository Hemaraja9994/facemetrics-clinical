import type { ViewId } from "../types";
import type { MeasurementDef, PointMap } from "../measure/engine";
import { along, angleAt, asymmetryPct, dist, faceAxes, mid } from "../measure/geometry";

/** Blepharoplasty & brow lift (Measurement Guide §2). Frontal, primary gaze, neutral forehead. */
const F: ViewId[] = ["frontal"];
const IC: [string, string, string] = ["en_R", "en_L", "intercanthal distance"];
const ax = (p: PointMap) => faceAxes(p.en_R, p.en_L);
/** Vertical (face-aligned) distance from a to b; + = b is lower on the face. */
const vdist = (p: PointMap, a: string, b: string) => along(p[a], p[b], ax(p).v);
/** Height of a brow point above the interpupillary line (face-aligned), + = above. */
const browHeight = (p: PointMap, id: string) => -along(mid(p.pupil_R, p.pupil_L), p[id], ax(p).v);

const sides = ["R", "L"] as const;
const S = (s: "R" | "L") => (s === "R" ? "right" : "left");

export const EYELID_MEASUREMENTS: MeasurementDef[] = [
  ...sides.flatMap((s): MeasurementDef[] => [
    { id: `pfw_${s}`, name: `Palpebral fissure width ${s}`, kind: "distance", views: F, side: s, endpoints: [`en_${s}`, `ex_${s}`], formula: "En–Ex", compute: (p) => dist(p[`en_${s}`], p[`ex_${s}`]), normaliser: IC },
    { id: `pfh_${s}`, name: `Palpebral fissure height ${s}`, kind: "distance", views: F, side: s, endpoints: [`ulm_${s}`, `llm_${s}`], formula: "ULM–LLM at pupil axis (direct)", compute: (p) => vdist(p, `ulm_${s}`, `llm_${s}`), normaliser: IC },
    { id: `mrd1_${s}`, name: `MRD1 ${s}`, kind: "distance", views: F, side: s, endpoints: [`pupil_${s}`, `ulm_${s}`, "en_R", "en_L"], formula: "pupil centre → ULM (vertical, face-aligned); + = lid above centre",
      compute: (p) => -vdist(p, `pupil_${s}`, `ulm_${s}`), normaliser: IC, staticFlags: ["corneal_reflex_protocol_required"] },
    { id: `mrd2_${s}`, name: `MRD2 ${s}`, kind: "distance", views: F, side: s, endpoints: [`pupil_${s}`, `llm_${s}`, "en_R", "en_L"], formula: "pupil centre → LLM (vertical, face-aligned)",
      compute: (p) => vdist(p, `pupil_${s}`, `llm_${s}`), normaliser: IC, staticFlags: ["corneal_reflex_protocol_required"] },
    { id: `scleral_show_${s}`, name: `Inferior scleral show ${s}`, kind: "offset", views: F, side: s, endpoints: [`il_${s}`, `llm_${s}`, "en_R", "en_L"], formula: "LLM − inferior limbus (vertical); > 0 = sclera visible below the iris",
      compute: (p) => vdist(p, `il_${s}`, `llm_${s}`), normaliser: IC },
    { id: `crease_${s}`, name: `Upper lid crease height ${s}`, kind: "distance", views: F, side: s, endpoints: [`crease_${s}`, `ulm_${s}`, "en_R", "en_L"], formula: "ULM → lid crease (vertical)",
      compute: (p) => vdist(p, `crease_${s}`, `ulm_${s}`), normaliser: IC },
    { id: `canthal_tilt_${s}`, name: `Canthal tilt ${s}`, kind: "angle", views: F, side: s, endpoints: [`en_${s}`, `ex_${s}`, "en_R", "en_L"], formula: "angle of En→Ex above the intercanthal line; + = lateral canthus higher",
      compute: (p) => { const a = faceAxes(p.en_R, p.en_L); const e = p[`en_${s}`], x = p[`ex_${s}`]; const lat = Math.abs(along(e, x, a.h)); const up = -along(e, x, a.v); return (Math.atan2(up, lat) * 180) / Math.PI; } },
    ...(["m", "c", "l"] as const).map((k): MeasurementDef => ({
      id: `brow_${k}_${s}`, name: `Brow ${k === "m" ? "medial" : k === "c" ? "central" : "lateral"} height ${s}`, kind: "distance", views: F, side: s,
      endpoints: [`br${k}_${s}`, "pupil_R", "pupil_L", "en_R", "en_L"], formula: "height above the interpupillary line (face-aligned)",
      compute: (p) => browHeight(p, `br${k}_${s}`), normaliser: IC })),
  ]),
  { id: "pf_height_asym", name: "Fissure height asymmetry R vs L", kind: "index", unit: "%", views: F, side: "bilateral", endpoints: ["ulm_R", "llm_R", "ulm_L", "llm_L", "en_R", "en_L"], formula: "|h R − h L| / mean × 100",
    compute: (p) => asymmetryPct(vdist(p, "ulm_R", "llm_R"), vdist(p, "ulm_L", "llm_L")) },
  ...(["m", "c", "l"] as const).map((k): MeasurementDef => ({
    id: `brow_${k}_asym`, name: `Brow ${k === "m" ? "medial" : k === "c" ? "central" : "lateral"} height asymmetry`, kind: "index", unit: "%", views: F, side: "bilateral",
    endpoints: [`br${k}_R`, `br${k}_L`, "pupil_R", "pupil_L", "en_R", "en_L"], formula: "|h R − h L| / mean × 100",
    compute: (p) => asymmetryPct(browHeight(p, `br${k}_R`), browHeight(p, `br${k}_L`)) })),
  { id: "brow_peak_R", name: "Brow contour angle R (medial–central–lateral)", kind: "angle", views: F, side: "R", endpoints: ["brm_R", "brc_R", "brl_R"], formula: "∠ Br-m–Br-c–Br-l (180° = flat)", compute: (p) => angleAt(p.brm_R, p.brc_R, p.brl_R) },
  { id: "brow_peak_L", name: "Brow contour angle L (medial–central–lateral)", kind: "angle", views: F, side: "L", endpoints: ["brm_L", "brc_L", "brl_L"], formula: "∠ Br-m–Br-c–Br-l (180° = flat)", compute: (p) => angleAt(p.brm_L, p.brc_L, p.brl_L) },
];
void S;
