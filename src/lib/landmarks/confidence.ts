import type { LandmarkDef } from "./catalog";
import type { Pose } from "../quality/gates";

export const CONFIDENCE_METHOD = "fm-heuristic-conf-1.0.0";

/**
 * MediaPipe Face Landmarker does not output per-landmark confidence.
 * This heuristic (documented, versioned) combines:
 *  - how well the mesh vertex represents the anatomical point (catalogue meshQuality)
 *  - head rotation: landmarks on the side turned away from the camera are likely occluded
 *  - overall capture quality score (0..100)
 * Anything below LOW_CONFIDENCE (0.6) is flagged for clinician review.
 * It is NOT a validated accuracy estimate; validation (inter-rater agreement,
 * pixel error vs expert annotation) is part of the pilot protocol.
 */
export function heuristicConfidence(def: LandmarkDef, pose: Pose | undefined, qualityScore: number): {
  confidence: number;
  visibility: "visible" | "occluded" | "uncertain";
} {
  let c = def.meshQuality === "good" ? 0.9 : 0.68;
  let visibility: "visible" | "occluded" | "uncertain" = "visible";
  if (pose) {
    const yaw = pose.yaw; // + = patient's right side toward camera
    const away = (def.side === "L" && yaw > 0) || (def.side === "R" && yaw < 0);
    const a = Math.abs(yaw);
    if (away && a > 25) {
      c -= Math.min(0.6, ((a - 25) / 40) * 0.6);
      visibility = a > 55 ? "occluded" : "uncertain";
    } else if (def.side === "midline" && a > 35) {
      c -= 0.1;
    }
    if (Math.abs(pose.pitch) > 12) c -= 0.1;
  }
  c *= 0.7 + 0.3 * Math.max(0, Math.min(1, qualityScore / 100));
  return { confidence: Math.max(0, Math.min(1, Math.round(c * 100) / 100)), visibility };
}
