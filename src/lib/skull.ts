/**
 * Landmark-aligned anatomical reference overlay for the 3D viewer.
 * This is a teaching drawing of typical bony landmarks, not patient-specific CT/CBCT geometry.
 */

export interface SkullAnchor { x: number; y: number; z: number }

export interface SkullPart {
  id: "maxilla" | "mandible" | "nasal" | "orbit_R" | "orbit_L" | "zygoma_R" | "zygoma_L";
  label: string;
  cx: number; cy: number; cz: number;
  sx: number; sy: number; sz: number;
}

function mid(a: SkullAnchor, b: SkullAnchor): SkullAnchor {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

/** Build simple ellipsoids from posed mesh points already in the 3D view's coordinate system. */
export function skullParts(mesh: SkullAnchor[]): SkullPart[] {
  if (mesh.length < 478) return [];
  const p = (i: number) => mesh[i];
  const nasion = p(168), tip = p(1), chin = p(152);
  const orbitR = mid(p(33), p(133)), orbitL = mid(p(263), p(362));
  const zyR = p(234), zyL = p(454);
  const goR = p(172), goL = p(397);
  const maxilla = mid(p(2), chin);
  const mandible = mid(goR, goL);
  return [
    { id: "nasal", label: "Nasal bone", cx: nasion.x, cy: (nasion.y + tip.y) / 2, cz: nasion.z, sx: 0.12, sy: 0.22, sz: 0.1 },
    { id: "orbit_R", label: "Right orbital rim", cx: orbitR.x, cy: orbitR.y, cz: orbitR.z, sx: 0.22, sy: 0.16, sz: 0.08 },
    { id: "orbit_L", label: "Left orbital rim", cx: orbitL.x, cy: orbitL.y, cz: orbitL.z, sx: 0.22, sy: 0.16, sz: 0.08 },
    { id: "zygoma_R", label: "Right zygoma", cx: zyR.x, cy: zyR.y, cz: zyR.z, sx: 0.16, sy: 0.14, sz: 0.12 },
    { id: "zygoma_L", label: "Left zygoma", cx: zyL.x, cy: zyL.y, cz: zyL.z, sx: 0.16, sy: 0.14, sz: 0.12 },
    { id: "maxilla", label: "Maxilla", cx: maxilla.x, cy: maxilla.y + 0.08, cz: maxilla.z, sx: 0.38, sy: 0.22, sz: 0.18 },
    { id: "mandible", label: "Mandible", cx: mandible.x, cy: chin.y + 0.12, cz: mandible.z, sx: 0.55, sy: 0.2, sz: 0.16 },
  ];
}
