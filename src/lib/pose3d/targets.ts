import type { Pose } from "@/lib/quality/gates";
import { VIEW_TARGETS } from "@/lib/quality/gates";
import type { ViewId } from "@/lib/types";

/**
 * Target head pose for each standard view, in the same convention as estimatePose:
 * yaw > 0 turns the patient's right cheek toward the camera, pitch > 0 raises the chin,
 * roll > 0 drops the patient's left eye.
 */
export const POSE_TARGETS: Record<ViewId, Pose> = {
  frontal: { yaw: 0, pitch: 0, roll: 0 },
  frontal_smile: { yaw: 0, pitch: 0, roll: 0 },
  right_oblique: { yaw: 45, pitch: 0, roll: 0 },
  left_oblique: { yaw: -45, pitch: 0, roll: 0 },
  right_lateral: { yaw: 90, pitch: 0, roll: 0 },
  left_lateral: { yaw: -90, pitch: 0, roll: 0 },
  basal: { yaw: 0, pitch: 58, roll: 0 },
  right_lateral_smile: { yaw: 90, pitch: 0, roll: 0 },
  posterior: { yaw: 180, pitch: 0, roll: 0 },
  frontal_pucker: { yaw: 0, pitch: 0, roll: 0 },
  nose_wrinkle: { yaw: 0, pitch: 0, roll: 0 },
  eyes_closed: { yaw: 0, pitch: 0, roll: 0 },
  eyes_closed_tight: { yaw: 0, pitch: 0, roll: 0 },
  eyes_upgaze: { yaw: 0, pitch: 0, roll: 0 },
  eyes_squint: { yaw: 0, pitch: 0, roll: 0 },
  brow_raised: { yaw: 0, pitch: 0, roll: 0 },
  brow_frown: { yaw: 0, pitch: 0, roll: 0 },
};

/** One-line positioning instruction for each view, read by the operator. */
export const POSE_INSTRUCTIONS: Record<ViewId, string> = {
  frontal: "Face the camera squarely. Eyes level, Frankfort horizontal level, lips gently closed.",
  frontal_smile: "Face the camera squarely and give a full natural smile. Keep the head level.",
  right_oblique: "Turn the patient toward their left by 45°, so the right cheek faces the camera. The nose tip lines up with the outer cheek.",
  left_oblique: "Turn the patient toward their right by 45°, so the left cheek faces the camera. The nose tip lines up with the outer cheek.",
  right_lateral: "Turn the patient a full 90° toward their left, so the right side faces the camera. Only the right eye is seen.",
  left_lateral: "Turn the patient a full 90° toward their right, so the left side faces the camera. Only the left eye is seen.",
  basal: "Tilt the head back until the nose tip sits between the inner eye corners and the eyebrows, so the nostrils and columella are seen.",
  right_lateral_smile: "Right profile as for the lateral view, with a full natural smile, to show tip droop or an active depressor septi.",
  posterior: "Patient faces away from the camera, head level. Hold the hair clear so both ears are seen from behind.",
  frontal_pucker: "Face the camera squarely and pucker the lips as if whistling.",
  nose_wrinkle: "Face the camera squarely and wrinkle the nose.",
  eyes_closed: "Close-up of both eyes and brows, framed across. Eyes gently closed, head level.",
  eyes_closed_tight: "Face the camera squarely and close the eyes as tightly as possible.",
  eyes_upgaze: "Close-up of both eyes and brows, framed across. Look up as far as possible without moving the head.",
  eyes_squint: "Close-up of both eyes and brows, framed across. Squint hard.",
  brow_raised: "Face the camera squarely, framed from hairline to nose tip, and raise the eyebrows as high as possible.",
  brow_frown: "Face the camera squarely, framed from hairline to nose tip, and frown deeply.",
};

/** True where the live face mesh gives a usable head pose for this view (not near 90° or chin-up). */
export function livePoseReliable(view: ViewId): boolean {
  return VIEW_TARGETS[view].meshRequired;
}

export interface PoseStep { text: string; done: boolean }

/**
 * Plain-language corrections from the live pose to the target, largest first.
 * Uses the view's own tolerances where they exist, otherwise 5°.
 */
export function poseCorrections(view: ViewId, live: Pose): PoseStep[] {
  const t = VIEW_TARGETS[view];
  const target = POSE_TARGETS[view];
  const steps: (PoseStep & { size: number })[] = [];
  const yawTol = t.yaw ? (t.yaw[1] - t.yaw[0]) / 2 : 5;
  const dy = target.yaw - live.yaw;
  steps.push({
    size: Math.abs(dy) / yawTol,
    done: Math.abs(dy) <= yawTol,
    text: Math.abs(dy) <= yawTol ? "Turn: on target"
      : `Turn ${Math.round(Math.abs(dy))}° toward the patient's ${dy > 0 ? "left" : "right"}`,
  });
  const pTol = t.pitchTol ?? 5;
  const dp = target.pitch - live.pitch;
  steps.push({
    size: Math.abs(dp) / pTol,
    done: Math.abs(dp) <= pTol,
    text: Math.abs(dp) <= pTol ? "Chin: on target" : `${dp > 0 ? "Raise" : "Lower"} the chin about ${Math.round(Math.abs(dp))}°`,
  });
  const rTol = t.rollTol ?? 3;
  steps.push({
    size: Math.abs(live.roll) / rTol,
    done: Math.abs(live.roll) <= rTol,
    text: Math.abs(live.roll) <= rTol ? "Level: on target"
      : `Tilt the head toward the patient's ${live.roll > 0 ? "right" : "left"} shoulder about ${Math.round(Math.abs(live.roll))}°`,
  });
  return steps.sort((a, b) => Number(a.done) - Number(b.done) || b.size - a.size).map(({ text, done }) => ({ text, done }));
}
