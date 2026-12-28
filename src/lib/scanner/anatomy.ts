import type { Point } from "@/lib/types";
import { MESH, meshMid, meshPoint, type MeshXY } from "./mesh";

export interface AnatomyLayer {
  cartilages: { id: string; label: string; points: Point[] }[];
  muscles: { id: string; label: string; points: Point[] }[];
  skeleton: { id: string; label: string; a: Point; b: Point }[];
}

/**
 * Landmark-aligned anatomical reference drawing. Teaching overlay only —
 * not patient-specific cartilage, muscle or CT geometry.
 */
export function buildAnatomyLayer(mesh: MeshXY[]): AnatomyLayer | null {
  const n = meshPoint(mesh, MESH.nasion);
  const tip = meshPoint(mesh, MESH.pronasale) ?? meshPoint(mesh, MESH.tip);
  const sn = meshPoint(mesh, MESH.subnasale);
  const alR = meshPoint(mesh, MESH.alareR);
  const alL = meshPoint(mesh, MESH.alareL);
  const enR = meshPoint(mesh, MESH.endocanthionR);
  const enL = meshPoint(mesh, MESH.endocanthionL);
  const zyR = mesh[234], zyL = mesh[454];
  const goR = mesh[172], goL = mesh[397];
  const chin = meshPoint(mesh, MESH.menton);
  const sto = meshMid(mesh, MESH.stomionUpper, MESH.stomionLower);
  if (!n || !tip || !sn || !alR || !alL) return null;

  const midX = (n.x + tip.x) / 2;
  const dorsumW = Math.hypot(alL.x - alR.x, alL.y - alR.y) * 0.18;

  const cartilages = [
    { id: "ulc_R", label: "Upper lateral cartilage R", points: diamond(n, { x: midX - dorsumW, y: (n.y + tip.y) / 2 }, tip, { x: alR.x + 4, y: (alR.y + n.y) / 2 }) },
    { id: "ulc_L", label: "Upper lateral cartilage L", points: diamond(n, { x: midX + dorsumW, y: (n.y + tip.y) / 2 }, tip, { x: alL.x - 4, y: (alL.y + n.y) / 2 }) },
    { id: "llc_R", label: "Lower lateral cartilage R", points: ellipsePoly(alR.x + (tip.x - alR.x) * 0.35, (alR.y + tip.y) / 2, Math.abs(tip.x - alR.x) * 0.55, Math.abs(sn.y - tip.y) * 0.55) },
    { id: "llc_L", label: "Lower lateral cartilage L", points: ellipsePoly(alL.x + (tip.x - alL.x) * 0.35, (alL.y + tip.y) / 2, Math.abs(tip.x - alL.x) * 0.55, Math.abs(sn.y - tip.y) * 0.55) },
    { id: "septum", label: "Septal cartilage", points: diamond(n, { x: midX - dorsumW * 0.35, y: (n.y + sn.y) / 2 }, sn, { x: midX + dorsumW * 0.35, y: (n.y + sn.y) / 2 }) },
  ];

  const muscles: AnatomyLayer["muscles"] = [];
  if (enR && enL && sto && chin) {
    muscles.push(
      { id: "oo_R", label: "Orbicularis oculi R", points: ellipsePoly(enR.x - 8, enR.y, 28, 16) },
      { id: "oo_L", label: "Orbicularis oculi L", points: ellipsePoly(enL.x + 8, enL.y, 28, 16) },
      { id: "oris", label: "Orbicularis oris", points: ellipsePoly(sto.x, sto.y, Math.abs((mesh[291]?.x ?? sto.x + 40) - (mesh[61]?.x ?? sto.x - 40)) * 0.55, 18) },
      { id: "lla", label: "Levator labii", points: [{ x: alR.x, y: alR.y }, { x: sn.x, y: sn.y - 6 }, { x: alL.x, y: alL.y }, { x: sto.x, y: sto.y - 10 }] },
    );
  }

  const skeleton: AnatomyLayer["skeleton"] = [];
  if (enR && enL) skeleton.push({ id: "bipupil", label: "Interorbital line", a: enR, b: enL });
  if (zyR && zyL) skeleton.push({ id: "bizygoma", label: "Bizygomatic line", a: zyR, b: zyL });
  if (goR && goL) skeleton.push({ id: "bigonion", label: "Bigonial line", a: goR, b: goL });
  skeleton.push({ id: "nasal_bone", label: "Nasal bone axis", a: n, b: { x: (n.x + tip.x) / 2, y: (n.y + tip.y) / 2 } });
  if (chin) skeleton.push({ id: "maxilla", label: "Maxillary midline", a: sn, b: chin });

  return { cartilages, muscles, skeleton };
}

function diamond(a: Point, b: Point, c: Point, d: Point): Point[] {
  return [a, b, c, d];
}

function ellipsePoly(cx: number, cy: number, rx: number, ry: number, n = 18): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
  }
  return pts;
}

export function pointInCircle(p: Point, cx: number, cy: number, r: number): boolean {
  return Math.hypot(p.x - cx, p.y - cy) <= r;
}
