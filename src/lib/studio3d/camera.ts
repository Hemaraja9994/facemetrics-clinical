/** Camera snaps and spotlight placement for the 3D relighting studio. */

export type CameraSnap =
  | "frontal"
  | "left_profile"
  | "right_profile"
  | "three_quarter_left"
  | "three_quarter_right"
  | "basal"
  | "top"
  | "reset";

export const CAMERA_SNAPS: { id: CameraSnap; label: string }[] = [
  { id: "frontal", label: "Frontal" },
  { id: "left_profile", label: "Left profile" },
  { id: "right_profile", label: "Right profile" },
  { id: "three_quarter_left", label: "3/4 left" },
  { id: "three_quarter_right", label: "3/4 right" },
  { id: "basal", label: "Basal" },
  { id: "top", label: "Top-down" },
  { id: "reset", label: "Center / Reset" },
];

export interface Vec3 { x: number; y: number; z: number }

/**
 * Camera position for a named clinical view. The face looks toward +z.
 * Patient left is +x in the un-mirrored photo mesh (image-right).
 */
export function cameraSnapPosition(snap: CameraSnap, dist = 4.6): Vec3 {
  switch (snap) {
    case "frontal":
    case "reset":
      return { x: 0, y: 0, z: dist };
    case "left_profile":
      return { x: dist, y: 0, z: 0.18 };
    case "right_profile":
      return { x: -dist, y: 0, z: 0.18 };
    case "three_quarter_left":
      return { x: dist * 0.68, y: 0.08, z: dist * 0.68 };
    case "three_quarter_right":
      return { x: -dist * 0.68, y: 0.08, z: dist * 0.68 };
    case "basal":
      return { x: 0, y: -dist * 0.82, z: dist * 0.38 };
    case "top":
      return { x: 0, y: dist * 0.88, z: dist * 0.28 };
    default: {
      const neverSnap: never = snap;
      return neverSnap;
    }
  }
}

/** Map Spotlight Width (X) and Height (Y) sliders in −1..1 onto a light position. */
export function spotlightPosition(widthX: number, heightY: number, radius = 3.4): Vec3 {
  const x = Math.max(-1, Math.min(1, widthX));
  const y = Math.max(-1, Math.min(1, heightY));
  const az = x * Math.PI * 0.72;
  const el = y * Math.PI * 0.48;
  return {
    x: Math.sin(az) * radius,
    y: Math.sin(el) * radius,
    z: Math.cos(az) * Math.cos(el) * radius,
  };
}

export type ViewMode = "texture" | "clay" | "topography";

export function viewModeLabel(mode: ViewMode): string {
  switch (mode) {
    case "texture": return "Photorealistic texture";
    case "clay": return "Clay / clinical mesh";
    case "topography": return "Topography / curvature";
    default: {
      const neverMode: never = mode;
      return neverMode;
    }
  }
}
