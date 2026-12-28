"use client";

import { getImageLandmarker } from "@/lib/client/mediapipe";
import { meshToPixels, type MeshXY } from "@/lib/scanner/mesh";

/** Detect the largest face mesh in a photo and return pixel-space points. */
export async function detectMeshFromSrc(src: string): Promise<{ mesh: MeshXY[]; width: number; height: number } | null> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const lm = await getImageLandmarker();
  const faces = lm.detect(img).faceLandmarks ?? [];
  if (!faces.length) return null;
  const span = (f: { y: number }[]) => Math.max(...f.map((p) => p.y)) - Math.min(...f.map((p) => p.y));
  const face = faces.reduce((a, b) => (span(b) > span(a) ? b : a));
  return { mesh: meshToPixels(face, img.naturalWidth, img.naturalHeight), width: img.naturalWidth, height: img.naturalHeight };
}
