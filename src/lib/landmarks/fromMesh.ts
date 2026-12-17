import type { Landmark, ViewId } from "../types";
import { isFarSide, LANDMARKS, MAPPING_VERSION } from "./catalog";
import { heuristicConfidence } from "./confidence";
import type { NormLm, Pose } from "../quality/gates";

export const MODEL_VERSION = "mediapipe-face-landmarker-float16-v1 (tasks-vision 0.10.x)";

/** Convert a 478-point normalised mesh into clinical landmarks in pixel coordinates. */
export function meshToLandmarks(
  mesh: NormLm[], view: ViewId, width: number, height: number, pose: Pose | undefined, qualityScore: number,
): Landmark[] {
  const out: Landmark[] = [];
  for (const def of LANDMARKS) {
    if (!def.views.includes(view) || isFarSide(def.side, view)) continue;
    const idx = def.mesh !== undefined ? [def.mesh] : def.meshAvg;
    if (!idx || idx.some((i) => !mesh[i])) continue;
    const x = idx.reduce((a, i) => a + mesh[i].x, 0) / idx.length;
    const y = idx.reduce((a, i) => a + mesh[i].y, 0) / idx.length;
    const z = idx.reduce((a, i) => a + mesh[i].z, 0) / idx.length;
    const { confidence, visibility } = heuristicConfidence(def, pose, qualityScore);
    out.push({
      id: def.id, name: def.name, abbreviation: def.abbreviation, side: def.side, view,
      x: x * width, y: y * height, z: z * width, confidence, visibility, source: "auto",
      modelVersion: MODEL_VERSION, mappingVersion: MAPPING_VERSION,
    });
  }
  return out;
}
