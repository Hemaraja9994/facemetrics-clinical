import type { Point } from "@/lib/types";

/** Pixel-space mesh point. MediaPipe Face Landmarker yields 478 of these. */
export interface MeshXY extends Point { z?: number }

export const MESH = {
  trichion: 10,
  glabella: 9,
  nasion: 168,
  rhinion: 6,
  tip: 1,
  pronasale: 4,
  columella: 94,
  subnasale: 2,
  labraleSuperius: 0,
  stomionUpper: 13,
  stomionLower: 14,
  pogonion: 199,
  menton: 152,
  pupilR: 468,
  pupilL: 473,
  endocanthionR: 133,
  endocanthionL: 362,
  exocanthionR: 33,
  exocanthionL: 263,
  alareR: 129,
  alareL: 358,
  subalareR: 64,
  subalareL: 294,
  nostrilR: 98,
  nostrilL: 327,
} as const;

export function meshPoint(mesh: MeshXY[], index: number): MeshXY | null {
  return mesh[index] ?? null;
}

export function meshMid(mesh: MeshXY[], a: number, b: number): MeshXY | null {
  const p = mesh[a], q = mesh[b];
  if (!p || !q) return null;
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: p.z !== undefined && q.z !== undefined ? (p.z + q.z) / 2 : undefined };
}

export function requirePoints(mesh: MeshXY[], indices: number[]): MeshXY[] | null {
  const pts = indices.map((i) => mesh[i]);
  return pts.every(Boolean) ? (pts as MeshXY[]) : null;
}

/** Convert normalised MediaPipe landmarks (0..1) into image pixels. */
export function meshToPixels(face: { x: number; y: number; z?: number }[], width: number, height: number): MeshXY[] {
  return face.map((p) => ({ x: p.x * width, y: p.y * height, z: p.z !== undefined ? p.z * width : undefined }));
}
