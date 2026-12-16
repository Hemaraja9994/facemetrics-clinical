import type { ViewId } from "../types";
import type { MeasurementDef, PointMap } from "../measure/engine";
import { along, asymmetryPct, dist, faceAxes, frontalMidline, signedDistToLine } from "../measure/geometry";
import { midlineOffset } from "./rhinoplasty";

/** Lip augmentation / reduction (Measurement Guide §4). */
const F: ViewId[] = ["frontal", "frontal_smile"];
const LAT: ViewId[] = ["right_lateral", "left_lateral"];
const CHW: [string, string, string] = ["ch_R", "ch_L", "lip width"];
const vd = (p: PointMap, a: string, b: string) => along(p[a], p[b], faceAxes(p.en_R, p.en_L).v);

/** Signed distance of P from the E-line (Prn–Pg); + = in front of (anterior to) the line. */
function eLine(p: PointMap, id: string): number {
  const d = signedDistToLine(p[id], p.prn, p.pg);
  // anterior side = the side where Sn is NOT (Sn always lies behind the E-line)
  const snSide = Math.sign(signedDistToLine(p.sn, p.prn, p.pg)) || 1;
  return -snSide * d;
}

export const LIP_MEASUREMENTS: MeasurementDef[] = [
  { id: "lip_width", name: "Lip width", kind: "distance", views: F, side: "bilateral", endpoints: ["ch_R", "ch_L"], formula: "Ch(R)–Ch(L)", compute: (p) => dist(p.ch_R, p.ch_L), normaliser: ["en_R", "en_L", "intercanthal distance"] },
  { id: "upper_vermilion", name: "Upper vermilion height (central)", kind: "distance", views: F, side: "midline", endpoints: ["ls", "sto", "en_R", "en_L"], formula: "Ls → Sto (vertical)", compute: (p) => vd(p, "ls", "sto"), normaliser: CHW },
  { id: "lower_vermilion", name: "Lower vermilion height (central)", kind: "distance", views: F, side: "midline", endpoints: ["sto", "li", "en_R", "en_L"], formula: "Sto → Li (vertical)", compute: (p) => vd(p, "sto", "li"), normaliser: CHW },
  { id: "upper_lower_ratio", name: "Upper : lower vermilion ratio", kind: "ratio", views: F, side: "midline", endpoints: ["ls", "sto", "li", "en_R", "en_L"], formula: "(Ls–Sto) / (Sto–Li) — descriptive, not an ideal", compute: (p) => vd(p, "ls", "sto") / vd(p, "sto", "li") },
  { id: "cupid_width", name: "Cupid's bow peak-to-peak width", kind: "distance", views: F, side: "bilateral", endpoints: ["cph_R", "cph_L"], formula: "Cph(R)–Cph(L)", compute: (p) => dist(p.cph_R, p.cph_L), normaliser: CHW },
  { id: "cupid_valley_depth", name: "Cupid's bow central valley depth", kind: "offset", views: F, side: "midline", endpoints: ["cph_R", "cph_L", "ls", "en_R", "en_L"], formula: "Ls below the peak-to-peak line (vertical)",
    compute: (p) => vd(p, "cph_R", "ls") - vd(p, "cph_R", "cph_L") / 2, normaliser: CHW },
  { id: "cupid_peak_asym", name: "Cupid's bow peak height asymmetry", kind: "offset", views: F, side: "bilateral", endpoints: ["cph_R", "cph_L", "en_R", "en_L"], formula: "vertical offset Cph L − Cph R; + = left peak lower", compute: (p) => vd(p, "cph_R", "cph_L"), normaliser: CHW },
  { id: "philtral_length", name: "Philtral length", kind: "distance", views: [...F, ...LAT], side: "midline", endpoints: ["sn", "ls"], formula: "Sn → Ls", compute: (p) => dist(p.sn, p.ls), normaliser: ["sn", "me", "lower facial height Sn–Me"] },
  { id: "commissure_vertical", name: "Commissure vertical offset (L − R)", kind: "offset", views: F, side: "bilateral", endpoints: ["ch_R", "ch_L", "en_R", "en_L"], formula: "face-aligned vertical offset; + = left commissure lower", compute: (p) => vd(p, "ch_R", "ch_L"), normaliser: CHW },
  { id: "commissure_horizontal_asym", name: "Commissure distance from midline, R vs L", kind: "index", unit: "%", views: F, side: "bilateral", endpoints: ["ch_R", "ch_L", "en_R", "en_L"], formula: "|d R − d L| / mean × 100",
    compute: (p) => asymmetryPct(Math.abs(midlineOffset(p, "ch_R")), Math.abs(midlineOffset(p, "ch_L"))) },
  { id: "lip_midline_offset", name: "Stomion offset from facial midline", kind: "offset", views: F, side: "midline", endpoints: ["sto", "en_R", "en_L"], formula: "+ = toward patient's left", compute: (p) => midlineOffset(p, "sto"), normaliser: CHW },
  { id: "upper_lip_eline", name: "Upper lip to E-line (Prn–Pg)", kind: "offset", views: LAT, side: "midline", endpoints: ["ls", "prn", "pg", "sn"], formula: "⟂ distance of Ls from Prn–Pg; + = in front of the line",
    compute: (p) => eLine(p, "ls"), normaliser: ["prn", "pg", "E-line length"] },
  { id: "lower_lip_eline", name: "Lower lip to E-line (Prn–Pg)", kind: "offset", views: LAT, side: "midline", endpoints: ["li", "prn", "pg", "sn"], formula: "⟂ distance of Li from Prn–Pg; + = in front of the line",
    compute: (p) => eLine(p, "li"), normaliser: ["prn", "pg", "E-line length"] },
];
void frontalMidline;
