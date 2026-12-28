import type { Point } from "@/lib/types";
import { frontalMidline, mid } from "@/lib/measure/geometry";
import { MESH, meshMid, meshPoint, type MeshXY } from "./mesh";

export interface GuidelineSet {
  midline: [Point, Point] | null;
  interpupillary: [Point, Point] | null;
  stomion: [Point, Point] | null;
  asymmetry: { left: Point[]; right: Point[]; midlineX: number } | null;
  callouts: { id: string; label: string; at: Point }[];
}

const CALLOUT_IDS = [
  { id: "interalar", label: "Interalar width", index: -1 },
  { id: "cleft", label: "Midface / cleft-nose effect", index: MESH.subnasale },
  { id: "tip", label: "Nasal tip deviation", index: MESH.pronasale },
  { id: "hump", label: "Dorsal hump", index: MESH.rhinion },
] as const;

/** Proportion and diagnostic guidelines derived from a frontal (or near-frontal) mesh. */
export function buildGuidelines(mesh: MeshXY[], width: number, height: number): GuidelineSet {
  const enR = meshPoint(mesh, MESH.endocanthionR);
  const enL = meshPoint(mesh, MESH.endocanthionL);
  const pupilR = meshPoint(mesh, MESH.pupilR) ?? enR;
  const pupilL = meshPoint(mesh, MESH.pupilL) ?? enL;
  const sto = meshMid(mesh, MESH.stomionUpper, MESH.stomionLower);
  const alR = meshPoint(mesh, MESH.alareR);
  const alL = meshPoint(mesh, MESH.alareL);
  const tip = meshPoint(mesh, MESH.pronasale) ?? meshPoint(mesh, MESH.tip);
  const sn = meshPoint(mesh, MESH.subnasale);
  const dorsum = meshPoint(mesh, MESH.rhinion) ?? meshPoint(mesh, MESH.nasion);

  let midline: [Point, Point] | null = null;
  if (enR && enL) {
    const [anchor, along] = frontalMidline(enR, enL);
    const dx = along.x - anchor.x, dy = along.y - anchor.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const span = Math.max(width, height);
    midline = [
      { x: anchor.x - ux * span, y: anchor.y - uy * span },
      { x: anchor.x + ux * span, y: anchor.y + uy * span },
    ];
  }

  const interpupillary = pupilR && pupilL
    ? extendHorizontal(pupilR, pupilL, width) : null;
  const stomion = sto ? [{ x: 0, y: sto.y }, { x: width, y: sto.y }] as [Point, Point] : null;

  const midX = midline ? (midline[0].x + midline[1].x) / 2 : width / 2;
  const leftPoly = collectSide(mesh, midX, "left");
  const rightPoly = collectSide(mesh, midX, "right");
  const asymmetry = leftPoly.length >= 3 && rightPoly.length >= 3
    ? { left: leftPoly, right: rightPoly, midlineX: midX }
    : null;

  const callouts: GuidelineSet["callouts"] = [];
  if (alR && alL) callouts.push({ id: "interalar", label: "Interalar width", at: mid(alR, alL) });
  if (sn) callouts.push({ id: "cleft", label: "Midface / cleft-nose effect", at: sn });
  if (tip) callouts.push({ id: "tip", label: "Nasal tip deviation", at: tip });
  if (dorsum) callouts.push({ id: "hump", label: "Dorsal hump", at: dorsum });

  return { midline, interpupillary, stomion, asymmetry, callouts };
}

function extendHorizontal(a: Point, b: Point, width: number): [Point, Point] {
  const y = (a.y + b.y) / 2;
  return [{ x: 0, y }, { x: width, y }];
}

function collectSide(mesh: MeshXY[], midX: number, side: "left" | "right"): Point[] {
  const oval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  const pts = oval.map((i) => mesh[i]).filter(Boolean) as MeshXY[];
  return pts.filter((p) => (side === "left" ? p.x >= midX : p.x <= midX)).map((p) => ({ x: p.x, y: p.y }));
}

export { CALLOUT_IDS };
