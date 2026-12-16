import { POSE_TARGETS } from "@/lib/pose3d/targets";
import type { ViewId } from "@/lib/types";

/** Views placed round the head by where the camera stands; every other view goes in the row below. */
export const RING_VIEWS: ViewId[] = ["frontal", "right_oblique", "right_lateral", "posterior", "left_lateral", "left_oblique", "basal"];

export const SHORT_LABEL: Partial<Record<ViewId, string>> = {
  frontal: "Frontal", right_oblique: "R oblique", left_oblique: "L oblique", right_lateral: "R lateral", left_lateral: "L lateral", posterior: "Posterior", basal: "Basal",
};

/**
 * Where a ring view sits, in percent of the compass box. The head faces the viewer, so the patient's right
 * is on screen left: x = cx − rx·sin(yaw), y = cy + ry·cos(yaw). Frontal is at the bottom (camera in front),
 * posterior at the top (camera behind), and basal below frontal (camera below the chin).
 */
export function ringPosition(view: ViewId, box = { cx: 50, cy: 43, rx: 39, ry: 30, basalY: 93 }): { x: number; y: number } {
  if (view === "basal") return { x: box.cx, y: box.basalY };
  const yaw = (POSE_TARGETS[view]?.yaw ?? 0) * Math.PI / 180;
  return { x: box.cx - box.rx * Math.sin(yaw), y: box.cy + box.ry * Math.cos(yaw) };
}

/** Latest photo per view, in capture order. */
export function latestPhotos(images: { id: string; view: ViewId }[]): Map<ViewId, string> {
  const m = new Map<ViewId, string>();
  for (const im of images) m.set(im.view, im.id);
  return m;
}
