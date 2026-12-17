import type { CalibrationStatus, Landmark, Point } from "../types";
import { dist } from "./geometry";

/**
 * Ways to give a photo a millimetre scale when no card or ruler was in the shot.
 *
 * - iris: the horizontal visible iris diameter ("white-to-white") is about 11.7 mm in adults
 *   (11.71 ± 0.42 mm, n = 390; Rüfer et al., Cornea 2005, doi 10.1097/01.ico.0000148312.01805.53).
 *   The person-to-person spread (about 3.6%) plus the error of finding the iris edge in a photo
 *   gives a scale that is an ESTIMATE, stated as roughly ± 8%.
 * - caliper: one landmark pair measured on the patient with a caliper. Exact, as far as the
 *   caliper reading and point placement are.
 * - transfer: the scale of another photo of the same session, carried over through a landmark
 *   pair seen in both (N–Sn). An estimate: head tilt between shots changes the projected length.
 */

export const IRIS_MM = 11.7;
export const IRIS_UNCERTAINTY_PCT = 8;
export const IRIS_SOURCE = { citation: "Rüfer F, Schröder A, Erb C. White-to-white corneal diameter: normal values in healthy humans obtained with the Orbscan II topography system. Cornea. 2005;24(3):259-61.", doi: "10.1097/01.ico.0000148312.01805.53" };
/** MediaPipe 478-point mesh: iris rings 469-472 and 474-477; 469↔471 and 474↔476 span the iris horizontally. */
export const IRIS_PAIRS: [number, number][] = [[469, 471], [474, 476]];
/** Above this, the two eyes disagree enough that the estimate should be checked. */
export const IRIS_DISAGREE_WARN_PCT = 15;
export const TRANSFER_EXTRA_PCT = 5;

export interface IrisResult {
  cal: CalibrationStatus;
  eyesPx: [number, number];
  disagreePct: number;
}

/** Scale from the iris diameter of a stored mesh (pixel coordinates). null when the mesh has no iris points. */
export function irisScale(mesh: [number, number][] | null | undefined): IrisResult | null {
  if (!mesh || mesh.length < 478) return null;
  const pt = (i: number): Point => ({ x: mesh[i][0], y: mesh[i][1] });
  const eyes = IRIS_PAIRS.map(([a, b]) => dist(pt(a), pt(b))) as [number, number];
  if (eyes.some((e) => !(e > 4))) return null;
  const avg = (eyes[0] + eyes[1]) / 2;
  const disagreePct = (Math.abs(eyes[0] - eyes[1]) / avg) * 100;
  // A horizontal segment of the average iris width, centred on the first iris, so the server can re-derive mm/px.
  const c = { x: (mesh[IRIS_PAIRS[0][0]][0] + mesh[IRIS_PAIRS[0][1]][0]) / 2, y: (mesh[IRIS_PAIRS[0][0]][1] + mesh[IRIS_PAIRS[0][1]][1]) / 2 };
  const p1 = { x: c.x - avg / 2, y: c.y }, p2 = { x: c.x + avg / 2, y: c.y };
  return {
    eyesPx: eyes, disagreePct,
    cal: {
      kind: "scale_reference", p1, p2, knownMm: IRIS_MM, mmPerPx: IRIS_MM / avg, method: "iris", estimated: true,
      uncertaintyPct: IRIS_UNCERTAINTY_PCT, note: `Estimated from the iris (${IRIS_MM} mm average adult iris width)`,
    },
  };
}

/** Landmark pairs a clinician can measure on the patient with a caliper. */
export const CALIPER_PAIRS: { id: string; a: string; b: string; label: string }[] = [
  { id: "en", a: "en_R", b: "en_L", label: "Inner eye corners (En–En)" },
  { id: "ex", a: "ex_R", b: "ex_L", label: "Outer eye corners (Ex–Ex)" },
  { id: "al", a: "al_R", b: "al_L", label: "Nose width (Al–Al)" },
  { id: "nsn", a: "n", b: "sn", label: "Nasion to subnasale (N–Sn)" },
  { id: "snme", a: "sn", b: "me", label: "Subnasale to chin (Sn–Me)" },
];

export function caliperScale(lms: Landmark[], pairId: string, mm: number): CalibrationStatus {
  const pair = CALIPER_PAIRS.find((p) => p.id === pairId);
  const a = lms.find((l) => l.id === pair?.a), b = lms.find((l) => l.id === pair?.b);
  if (!pair || !a || !b) throw new Error("Both points of that pair must be on the photo first");
  if (!(mm > 0 && mm < 500)) throw new Error("Enter the caliper reading in mm");
  const px = dist(a, b);
  if (!(px > 10)) throw new Error("Those two points are too close together");
  return { kind: "scale_reference", p1: { x: a.x, y: a.y }, p2: { x: b.x, y: b.y }, knownMm: mm, mmPerPx: mm / px, method: "caliper", note: `Caliper on patient: ${pair.label} = ${mm} mm` };
}

/** Landmark pair used to carry a scale between views of one session. */
export const TRANSFER_PAIR = ["n", "sn"] as const;

/**
 * Carry a scale from a source photo to a target photo through N–Sn.
 * Returns null when either photo lacks N or Sn, or the source has no scale.
 */
export function transferScale(source: { cal: CalibrationStatus; lms: Landmark[]; label: string }, target: Landmark[]): CalibrationStatus | null {
  if (source.cal.kind !== "scale_reference") return null;
  const get = (ls: Landmark[], id: string) => ls.find((l) => l.id === id);
  const [a, b] = TRANSFER_PAIR;
  const sa = get(source.lms, a), sb = get(source.lms, b), ta = get(target, a), tb = get(target, b);
  if (!sa || !sb || !ta || !tb) return null;
  const mm = dist(sa, sb) * source.cal.mmPerPx;
  const px = dist(ta, tb);
  if (!(px > 10) || !(mm > 0)) return null;
  const base = source.cal.estimated ? source.cal.uncertaintyPct ?? IRIS_UNCERTAINTY_PCT : 2;
  return {
    kind: "scale_reference", p1: { x: ta.x, y: ta.y }, p2: { x: tb.x, y: tb.y }, knownMm: Math.round(mm * 10) / 10, mmPerPx: mm / px,
    method: "transfer", estimated: true, uncertaintyPct: base + TRANSFER_EXTRA_PCT,
    note: `Carried from the ${source.label} through N–Sn (${(Math.round(mm * 10) / 10).toFixed(1)} mm)`,
  };
}

/** Plain words for the calibration status line. */
export function describeScale(cal: CalibrationStatus): string {
  if (cal.kind === "none") return "No scale yet. Angles and ratios are shown; millimetres need a scale.";
  const est = cal.estimated ? `, estimated (about ± ${cal.uncertaintyPct ?? IRIS_UNCERTAINTY_PCT}%)` : "";
  switch (cal.method) {
    case "card": return `Scale from the calibration card${cal.tiltPct != null ? ` (edges agree within ${cal.tiltPct}%)` : ""}`;
    case "caliper": return `Scale from a caliper reading on the patient (${cal.knownMm} mm)`;
    case "iris": return `Scale estimated from the iris${est}`;
    case "transfer": return `Scale carried from another photo of this session${est}`;
    default: return `Scale from a ruler in the photo (${cal.knownMm} mm)`;
  }
}
