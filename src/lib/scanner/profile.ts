import type { Point } from "@/lib/types";
import { angleAt, angleBetweenLines } from "@/lib/measure/geometry";
import { MESH, meshPoint, type MeshXY } from "./mesh";

export interface ProfileContours {
  dorsum: Point[];
  tipChain: Point[];
  nasofacialDeg: number | null;
  nasolabialDeg: number | null;
  facing: "left" | "right";
}

/**
 * Profile contour lines and angles from a lateral (or 3/4) mesh.
 * Nasofacial: facial plane (glabella–pogonion) vs nasal dorsum (nasion–tip).
 * Nasolabial: columella–subnasale–upper lip.
 */
export function buildProfileContours(mesh: MeshXY[]): ProfileContours | null {
  const g = meshPoint(mesh, MESH.glabella);
  const n = meshPoint(mesh, MESH.nasion);
  const rhinion = meshPoint(mesh, MESH.rhinion);
  const tip = meshPoint(mesh, MESH.pronasale) ?? meshPoint(mesh, MESH.tip);
  const cm = meshPoint(mesh, MESH.columella);
  const sn = meshPoint(mesh, MESH.subnasale);
  const ls = meshPoint(mesh, MESH.labraleSuperius);
  const pg = meshPoint(mesh, MESH.pogonion) ?? meshPoint(mesh, MESH.menton);
  if (!n || !tip || !sn || !ls) return null;

  const dorsum = [n, rhinion, tip].filter(Boolean) as Point[];
  const tipChain = [tip, cm, sn, ls].filter(Boolean) as Point[];
  const facing: "left" | "right" = tip.x >= n.x ? "right" : "left";

  let nasofacialDeg: number | null = null;
  if (g && pg) nasofacialDeg = angleBetweenLines(g, pg, n, tip);

  let nasolabialDeg: number | null = null;
  if (cm) nasolabialDeg = angleAt(cm, sn, ls);

  return { dorsum, tipChain, nasofacialDeg, nasolabialDeg, facing };
}

/** Horizontal mirror of a point about the image centre, for inward-facing profile pairs. */
export function mirrorX(p: Point, width: number): Point {
  return { x: width - p.x, y: p.y, z: p.z };
}
