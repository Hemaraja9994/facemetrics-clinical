import type { ViewId } from "../types";
import type { MeasurementDef, PointMap } from "../measure/engine";
import { angleAt, angleBetweenLines, asymmetryPct, dist, frontalMidline, signedDistToLine } from "../measure/geometry";

/**
 * Rhinoplasty measurement set (App Brief, Module 1).
 * Definitions are standard published conventions and are marked
 * "pending surgeon approval" until confirmed by the clinical team.
 * No value here is an "ideal"; comparison is only against stored
 * population reference data (see reference/).
 */

const FRONTAL: ViewId[] = ["frontal", "frontal_smile"];
const LATERAL: ViewId[] = ["right_lateral", "left_lateral"];
const BASAL: ViewId[] = ["basal"];

/** Signed offset of P from the facial midline, positive toward the PATIENT's left. */
export function midlineOffset(p: PointMap, id: string): number {
  const [a, b] = frontalMidline(p.en_R, p.en_L);
  const toLeft = { x: p.en_L.x - p.en_R.x, y: p.en_L.y - p.en_R.y };
  const len = Math.hypot(toLeft.x, toLeft.y);
  const pt = p[id];
  // perpendicular distance from midline, sign by projection on the R→L axis
  const d = Math.abs(signedDistToLine(pt, a, b));
  const s = Math.sign(((pt.x - a.x) * toLeft.x + (pt.y - a.y) * toLeft.y) / len);
  return d * (s || 1);
}

const acFor = (v: ViewId) => (v === "left_lateral" ? "ac_L" : "ac_R");

export const RHINOPLASTY_MEASUREMENTS: MeasurementDef[] = [
  // ---------------- Frontal ----------------
  { id: "intercanthal", name: "Intercanthal distance", kind: "distance", views: FRONTAL, side: "bilateral",
    endpoints: ["en_R", "en_L"], formula: "En(R)–En(L)", compute: (p) => dist(p.en_R, p.en_L), normaliser: ["ex_R", "ex_L", "biocular width"] },
  { id: "nasal_width", name: "Nasal (alar) width", kind: "distance", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L"], formula: "Al(R)–Al(L)", compute: (p) => dist(p.al_R, p.al_L), normaliser: ["en_R", "en_L", "intercanthal distance"] },
  { id: "alar_base_width", name: "Alar base width", kind: "distance", views: FRONTAL, side: "bilateral",
    endpoints: ["sbal_R", "sbal_L"], formula: "Sbal(R)–Sbal(L)", compute: (p) => dist(p.sbal_R, p.sbal_L), normaliser: ["en_R", "en_L", "intercanthal distance"] },
  { id: "alar_intercanthal_ratio", name: "Alar width / intercanthal distance", kind: "ratio", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L", "en_R", "en_L"], formula: "(Al–Al) / (En–En)", compute: (p) => dist(p.al_R, p.al_L) / dist(p.en_R, p.en_L) },
  { id: "nasal_facial_width_ratio", name: "Nasal width / facial width", kind: "ratio", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L", "zy_R", "zy_L"], formula: "(Al–Al) / (Zy*–Zy*)", compute: (p) => dist(p.al_R, p.al_L) / dist(p.zy_R, p.zy_L),
    staticFlags: ["facial_width_is_mesh_surrogate"] },
  { id: "nasal_mouth_ratio", name: "Nasal width / mouth width", kind: "ratio", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L", "ch_R", "ch_L"], formula: "(Al–Al) / (Ch–Ch)", compute: (p) => dist(p.al_R, p.al_L) / dist(p.ch_R, p.ch_L) },
  { id: "alar_flare_ratio", name: "Alar flare (alar width / alar base width)", kind: "ratio", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L", "sbal_R", "sbal_L"], formula: "(Al–Al) / (Sbal–Sbal)", compute: (p) => dist(p.al_R, p.al_L) / dist(p.sbal_R, p.sbal_L) },
  { id: "nasal_axis_deviation", name: "Nasal axis deviation (N→Sn vs facial midline)", kind: "angle", views: FRONTAL, side: "midline",
    endpoints: ["n", "sn", "en_R", "en_L"], formula: "angle between N→Sn and the perpendicular bisector of En–En; sign + = toward patient's left",
    compute: (p) => {
      const [a, b] = frontalMidline(p.en_R, p.en_L);
      const ang = angleBetweenLines(a, b, p.n, p.sn);
      const sign = Math.sign(midlineOffset(p, "sn") - midlineOffset(p, "n")) || 1;
      return ang * sign;
    } },
  { id: "tip_midline_offset", name: "Tip (Prn) offset from facial midline", kind: "offset", views: FRONTAL, side: "midline",
    endpoints: ["prn", "en_R", "en_L"], formula: "signed ⟂ distance of Prn from En–En bisector; + = patient's left",
    compute: (p) => midlineOffset(p, "prn"), normaliser: ["en_R", "en_L", "intercanthal distance"] },
  { id: "dorsum_midline_offset", name: "Mid-dorsum (Rhi) offset from facial midline", kind: "offset", views: FRONTAL, side: "midline",
    endpoints: ["rhi", "en_R", "en_L"], formula: "signed ⟂ distance of Rhi from En–En bisector; + = patient's left",
    compute: (p) => midlineOffset(p, "rhi"), normaliser: ["en_R", "en_L", "intercanthal distance"] },
  { id: "alar_asymmetry", name: "Alar asymmetry (Al distance from midline, R vs L)", kind: "index", unit: "%", views: FRONTAL, side: "bilateral",
    endpoints: ["al_R", "al_L", "en_R", "en_L"], formula: "|d(Al R) − d(Al L)| / mean × 100",
    compute: (p) => asymmetryPct(Math.abs(midlineOffset(p, "al_R")), Math.abs(midlineOffset(p, "al_L"))) },
  { id: "alar_base_asymmetry", name: "Alar base position asymmetry (R vs L)", kind: "index", unit: "%", views: FRONTAL, side: "bilateral",
    endpoints: ["sbal_R", "sbal_L", "en_R", "en_L"], formula: "|d(Sbal R) − d(Sbal L)| / mean × 100",
    compute: (p) => asymmetryPct(Math.abs(midlineOffset(p, "sbal_R")), Math.abs(midlineOffset(p, "sbal_L"))) },
  { id: "third_upper", name: "Upper facial third (Tr*–G) share", kind: "index", unit: "%", views: FRONTAL, side: "midline",
    endpoints: ["tr", "g", "sn", "me"], formula: "(Tr–G)/(Tr–Me) × 100", staticFlags: ["trichion_is_mesh_surrogate_place_hairline_manually"],
    compute: (p) => (100 * dist(p.tr, p.g)) / (dist(p.tr, p.g) + dist(p.g, p.sn) + dist(p.sn, p.me)) },
  { id: "third_middle", name: "Middle facial third (G–Sn) share", kind: "index", unit: "%", views: FRONTAL, side: "midline",
    endpoints: ["tr", "g", "sn", "me"], formula: "(G–Sn)/(Tr–Me) × 100", staticFlags: ["trichion_is_mesh_surrogate_place_hairline_manually"],
    compute: (p) => (100 * dist(p.g, p.sn)) / (dist(p.tr, p.g) + dist(p.g, p.sn) + dist(p.sn, p.me)) },
  { id: "third_lower", name: "Lower facial third (Sn–Me) share", kind: "index", unit: "%", views: FRONTAL, side: "midline",
    endpoints: ["tr", "g", "sn", "me"], formula: "(Sn–Me)/(Tr–Me) × 100", staticFlags: ["trichion_is_mesh_surrogate_place_hairline_manually"],
    compute: (p) => (100 * dist(p.sn, p.me)) / (dist(p.tr, p.g) + dist(p.g, p.sn) + dist(p.sn, p.me)) },
  { id: "lower_third_split", name: "Upper lip / lower lip-chin (Sn–Sto : Sto–Me)", kind: "ratio", views: FRONTAL, side: "midline",
    endpoints: ["sn", "sto", "me"], formula: "(Sn–Sto) / (Sto–Me)", compute: (p) => dist(p.sn, p.sto) / dist(p.sto, p.me) },
  { id: "fifth_eye_R", name: "Eye fissure width R / intercanthal", kind: "ratio", views: FRONTAL, side: "R",
    endpoints: ["ex_R", "en_R", "en_L"], formula: "(Ex R–En R) / (En–En)", compute: (p) => dist(p.ex_R, p.en_R) / dist(p.en_R, p.en_L) },
  { id: "fifth_eye_L", name: "Eye fissure width L / intercanthal", kind: "ratio", views: FRONTAL, side: "L",
    endpoints: ["ex_L", "en_L", "en_R"], formula: "(Ex L–En L) / (En–En)", compute: (p) => dist(p.ex_L, p.en_L) / dist(p.en_R, p.en_L) },
  { id: "nasal_length_frontal", name: "Nasal height (N–Sn, frontal)", kind: "distance", views: FRONTAL, side: "midline",
    endpoints: ["n", "sn"], formula: "N–Sn", compute: (p) => dist(p.n, p.sn), normaliser: ["n", "me", "N–Me facial height"] },
  { id: "nasal_index_frontal", name: "Nasal index (Al–Al / N–Sn × 100)", kind: "index", unit: "%", views: FRONTAL, side: "midline",
    endpoints: ["al_R", "al_L", "n", "sn"], formula: "(Al–Al)/(N–Sn) × 100", compute: (p) => (100 * dist(p.al_R, p.al_L)) / dist(p.n, p.sn) },

  // ---------------- Lateral (profile) ----------------
  { id: "nasofrontal_angle", name: "Nasofrontal angle", kind: "angle", views: LATERAL, side: "midline",
    endpoints: ["g", "n", "prn"], formula: "∠ G–N–Prn (tangent convention: G–N and N–Prn lines)", compute: (p) => angleAt(p.g, p.n, p.prn) },
  { id: "nasolabial_angle", name: "Nasolabial (columellolabial) angle", kind: "angle", views: LATERAL, side: "midline",
    endpoints: ["cm", "sn", "ls"], formula: "∠ Cm–Sn–Ls", compute: (p) => angleAt(p.cm, p.sn, p.ls) },
  { id: "nasofacial_angle", name: "Nasofacial angle", kind: "angle", views: LATERAL, side: "midline",
    endpoints: ["g", "pg", "n", "prn"], formula: "angle between facial plane G–Pg and nasal dorsum line N–Prn",
    compute: (p) => angleBetweenLines(p.g, p.pg, p.n, p.prn) },
  { id: "nasomental_angle", name: "Nasomental angle", kind: "angle", views: LATERAL, side: "midline",
    endpoints: ["n", "prn", "pg"], formula: "∠ N–Prn–Pg", compute: (p) => angleAt(p.n, p.prn, p.pg) },
  { id: "nasal_length", name: "Nasal length (N–Prn)", kind: "distance", views: LATERAL, side: "midline",
    endpoints: ["n", "prn"], formula: "N–Prn", compute: (p) => dist(p.n, p.prn), normaliser: ["g", "sn", "midface height G–Sn"] },
  { id: "nasal_length_midface_ratio", name: "Nasal length / midface height", kind: "ratio", views: LATERAL, side: "midline",
    endpoints: ["n", "prn", "g", "sn"], formula: "(N–Prn) / (G–Sn)", compute: (p) => dist(p.n, p.prn) / dist(p.g, p.sn) },
  { id: "goode_ratio", name: "Tip projection / nasal length (Goode)", kind: "ratio", views: LATERAL, side: "midline",
    endpoints: (v) => ["n", "prn", acFor(v)], formula: "⟂ distance Prn to line N–Ac  ÷  N–Prn",
    compute: (p, v) => Math.abs(signedDistToLine(p.prn, p.n, p[acFor(v)])) / dist(p.n, p.prn) },
  { id: "tip_projection", name: "Tip projection (Ac–Prn, Goode construction)", kind: "distance", views: LATERAL, side: "midline",
    endpoints: (v) => ["n", "prn", acFor(v)], formula: "⟂ distance Prn to line N–Ac",
    compute: (p, v) => Math.abs(signedDistToLine(p.prn, p.n, p[acFor(v)])), normaliser: ["n", "prn", "nasal length N–Prn"] },
  { id: "tip_rotation_horizontal", name: "Tip rotation (Sn→Prn vs image horizontal)", kind: "angle", views: LATERAL, side: "midline",
    endpoints: ["sn", "prn"], formula: "angle of Sn→Prn above true horizontal",
    staticFlags: ["requires_natural_head_position_or_FH_level"],
    compute: (p) => { const dx = Math.abs(p.prn.x - p.sn.x); const dy = p.sn.y - p.prn.y; return (Math.atan2(dy, dx) * 180) / Math.PI; } },
  { id: "supratip_break", name: "Supratip break depth", kind: "offset", views: LATERAL, side: "midline",
    endpoints: ["sp", "n", "prn"], formula: "⟂ distance of Sp behind line N–Prn",
    compute: (p) => Math.abs(signedDistToLine(p.sp, p.n, p.prn)), normaliser: ["n", "prn", "nasal length N–Prn"] },

  // ---------------- Basal ----------------
  { id: "nasal_base_width", name: "Nasal base width (basal)", kind: "distance", views: BASAL, side: "bilateral",
    endpoints: ["al_R", "al_L"], formula: "Al(R)–Al(L) on basal view", compute: (p) => dist(p.al_R, p.al_L), normaliser: ["prn", "sn", "Prn–Sn (lobule+columella)"] },
  { id: "nostril_shape_R", name: "Nostril width/length R", kind: "ratio", views: BASAL, side: "R",
    endpoints: ["nos_R_lat", "nos_R_med", "nos_R_ap", "nos_R_base"], formula: "(lat–med) / (apex–base)",
    compute: (p) => dist(p.nos_R_lat, p.nos_R_med) / dist(p.nos_R_ap, p.nos_R_base) },
  { id: "nostril_shape_L", name: "Nostril width/length L", kind: "ratio", views: BASAL, side: "L",
    endpoints: ["nos_L_lat", "nos_L_med", "nos_L_ap", "nos_L_base"], formula: "(lat–med) / (apex–base)",
    compute: (p) => dist(p.nos_L_lat, p.nos_L_med) / dist(p.nos_L_ap, p.nos_L_base) },
  { id: "nostril_length_asymmetry", name: "Nostril length asymmetry", kind: "index", unit: "%", views: BASAL, side: "bilateral",
    endpoints: ["nos_R_ap", "nos_R_base", "nos_L_ap", "nos_L_base"], formula: "|len R − len L| / mean × 100",
    compute: (p) => asymmetryPct(dist(p.nos_R_ap, p.nos_R_base), dist(p.nos_L_ap, p.nos_L_base)) },
  { id: "nostril_axis_R", name: "Nostril axis angle R (to columella line)", kind: "angle", views: BASAL, side: "R",
    endpoints: ["nos_R_ap", "nos_R_base", "prn", "sn"], formula: "angle between nostril long axis (base→apex) and Sn→Prn",
    compute: (p) => angleBetweenLines(p.nos_R_base, p.nos_R_ap, p.sn, p.prn) },
  { id: "nostril_axis_L", name: "Nostril axis angle L (to columella line)", kind: "angle", views: BASAL, side: "L",
    endpoints: ["nos_L_ap", "nos_L_base", "prn", "sn"], formula: "angle between nostril long axis (base→apex) and Sn→Prn",
    compute: (p) => angleBetweenLines(p.nos_L_base, p.nos_L_ap, p.sn, p.prn) },
  { id: "basal_tip_deviation", name: "Tip deviation on basal view", kind: "offset", views: BASAL, side: "midline",
    endpoints: ["prn", "al_R", "al_L", "sn"], formula: "offset of Prn from Sn along the Al(R)→Al(L) axis; + = patient's left",
    compute: (p) => {
      const v = { x: p.al_L.x - p.al_R.x, y: p.al_L.y - p.al_R.y };
      const len = Math.hypot(v.x, v.y);
      return ((p.prn.x - p.sn.x) * v.x + (p.prn.y - p.sn.y) * v.y) / len;
    }, normaliser: ["al_R", "al_L", "nasal base width"] },
];

/** Items from the App Brief that are not yet automated: shown as "record manually". */
export const RHINOPLASTY_PLANNED = [
  "Dorsal aesthetic lines (contour tracing)",
  "Radix height and dorsal height (needs corneal plane / depth)",
  "Dorsal contour (hump) profile curve",
  "Columellar show (needs alar rim contour)",
  "Tip-defining points",
  "Columellar width (basal)",
  "Postoperative swelling / ecchymosis region scores (see Compare view colour-change map)",
];
