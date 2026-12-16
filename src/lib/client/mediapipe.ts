"use client";

import type { FaceLandmarker, FaceLandmarkerResult } from "@mediapipe/tasks-vision";

/**
 * Loads MediaPipe Face Landmarker from this app's own origin (/public):
 * no images or video ever leave the device for landmark detection.
 * Two instances are kept: VIDEO mode for the live guide, IMAGE mode for the
 * full-resolution still that is actually measured.
 */
let videoLm: Promise<FaceLandmarker> | null = null;
let imageLm: Promise<FaceLandmarker> | null = null;

async function create(runningMode: "VIDEO" | "IMAGE"): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  const opts = {
    baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate: "GPU" as const },
    runningMode, numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false,
    minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  };
  try {
    return await FaceLandmarker.createFromOptions(fileset, opts);
  } catch {
    // Some Android WebViews lack WebGL2 – fall back to CPU.
    return await FaceLandmarker.createFromOptions(fileset, { ...opts, baseOptions: { ...opts.baseOptions, delegate: "CPU" } });
  }
}

// A failed load is forgotten, so the next call tries again instead of repeating the old error.
export function getVideoLandmarker() { return (videoLm ??= create("VIDEO").catch((e) => { videoLm = null; throw e; })); }
export function getImageLandmarker() { return (imageLm ??= create("IMAGE").catch((e) => { imageLm = null; throw e; })); }

export function blendshapeMap(r: FaceLandmarkerResult): Record<string, number> | undefined {
  const cats = r.faceBlendshapes?.[0]?.categories;
  if (!cats) return undefined;
  return Object.fromEntries(cats.map((c) => [c.categoryName, c.score]));
}
