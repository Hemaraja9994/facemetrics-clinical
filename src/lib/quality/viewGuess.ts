import type { Pose } from "./gates";
import type { ViewId } from "../types";

/**
 * Best guess of the photographic view from head pose, for photos imported in bulk.
 * yaw > 0 means the patient's right cheek faces the camera (see estimatePose).
 * Returns null when no face was found (a profile or basal view often defeats the face mesh),
 * so the clinician chooses. The guess is always shown and can be changed.
 */
export function guessView(pose: Pose | null, blendshapes?: Record<string, number>): ViewId | null {
  if (!pose) return null;
  const a = Math.abs(pose.yaw);
  if (a <= 15) {
    const smile = Math.max(blendshapes?.mouthSmileLeft ?? 0, blendshapes?.mouthSmileRight ?? 0);
    return smile >= 0.4 ? "frontal_smile" : "frontal";
  }
  if (a <= 65) return pose.yaw > 0 ? "right_oblique" : "left_oblique";
  return pose.yaw > 0 ? "right_lateral" : "left_lateral";
}
