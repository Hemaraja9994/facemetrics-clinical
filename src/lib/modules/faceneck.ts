import type { ViewId } from "../types";
import type { MeasurementDef, PointMap } from "../measure/engine";
import { angleAt, dist, frontalMidline, mid, applySimilarity } from "../measure/geometry";

/** Face & neck lift (Measurement Guide §3). Contour metrics are descriptive; no "lift amount". */
const F: ViewId[] = ["frontal"];
const LAT: ViewId[] = ["right_lateral", "left_lateral"];

/**
 * Jawline mirror asymmetry: reflect the right jaw contour across the facial
 * midline and measure its mean distance to the left contour, normalised by
 * bigonial width. 0 = perfectly mirror-symmetric.
 */
export function jawMirrorAsymmetry(p: PointMap): number {
  const [a, b] = frontalMidline(p.en_R, p.en_L);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const reflect = (q: { x: number; y: number }) => {
    const t = (q.x - a.x) * ux + (q.y - a.y) * uy;
    const fx = a.x + t * ux, fy = a.y + t * uy;
    return { x: 2 * fx - q.x, y: 2 * fy - q.y };
  };
  const pairs: [string, string][] = [["go_R", "go_L"], ["jaw1_R", "jaw1_L"], ["jaw2_R", "jaw2_L"], ["jaw3_R", "jaw3_L"]];
  const d = pairs.reduce((s, [r, l]) => s + dist(reflect(p[r]), p[l]), 0) / pairs.length;
  return d / dist(p.go_R, p.go_L);
}
void mid; void applySimilarity;

export const FACENECK_MEASUREMENTS: MeasurementDef[] = [
  { id: "lower_face_height", name: "Lower facial height (Sn–Me)", kind: "distance", views: [...F, ...LAT], side: "midline", endpoints: ["sn", "me"], formula: "Sn → Me", compute: (p) => dist(p.sn, p.me), normaliser: ["n", "me", "N–Me facial height"] },
  { id: "lower_face_ratio", name: "Lower / total facial height", kind: "ratio", views: [...F, ...LAT], side: "midline", endpoints: ["sn", "me", "n"], formula: "(Sn–Me) / (N–Me)", compute: (p) => dist(p.sn, p.me) / dist(p.n, p.me) },
  { id: "bigonial_bizygomatic", name: "Bigonial / facial width", kind: "ratio", views: F, side: "bilateral", endpoints: ["go_R", "go_L", "zy_R", "zy_L"], formula: "(Go*–Go*) / (Zy*–Zy*)", compute: (p) => dist(p.go_R, p.go_L) / dist(p.zy_R, p.zy_L), staticFlags: ["gonion_is_contour_surrogate"] },
  { id: "jaw_mirror_asym", name: "Jawline contour mirror asymmetry", kind: "index", views: F, side: "bilateral", endpoints: ["go_R", "go_L", "jaw1_R", "jaw1_L", "jaw2_R", "jaw2_L", "jaw3_R", "jaw3_L", "en_R", "en_L"], formula: "mean |reflect(R) − L| / bigonial width (0 = symmetric)",
    compute: jawMirrorAsymmetry, staticFlags: ["gonion_is_contour_surrogate"] },
  { id: "mandibular_angle_R", name: "Jaw contour angle R (Go–J2–Me)", kind: "angle", views: F, side: "R", endpoints: ["go_R", "jaw2_R", "me"], formula: "∠ Go*–J2–Me (frontal contour descriptor)", compute: (p) => angleAt(p.go_R, p.jaw2_R, p.me) },
  { id: "mandibular_angle_L", name: "Jaw contour angle L (Go–J2–Me)", kind: "angle", views: F, side: "L", endpoints: ["go_L", "jaw2_L", "me"], formula: "∠ Go*–J2–Me (frontal contour descriptor)", compute: (p) => angleAt(p.go_L, p.jaw2_L, p.me) },
  { id: "cervicomental_angle", name: "Cervicomental angle", kind: "angle", views: LAT, side: "midline", endpoints: ["smt", "cs", "nk"], formula: "∠ Smt–C–Nk: submental tangent vs anterior neck tangent, vertex at the cervicomental point",
    compute: (p) => angleAt(p.smt, p.cs, p.nk), staticFlags: ["requires_natural_head_position_or_FH_level"] },
];
