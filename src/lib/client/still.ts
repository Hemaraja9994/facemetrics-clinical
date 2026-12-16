"use client";

import { computeImageStats, estimatePose, evaluateQuality, type ImageStats, type NormLm } from "@/lib/quality/gates";
import { guessView } from "@/lib/quality/viewGuess";
import { blendshapeMap, getImageLandmarker } from "@/lib/client/mediapipe";
import { meshToLandmarks, MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { readExif, type CameraExif } from "@/lib/exif";
import type { Landmark, QualityReport, ViewId } from "@/lib/types";

/** Photos larger than this on the long side are scaled down (about 24 megapixels at 3:2). */
export const MAX_LONG_SIDE = 6000;
/** The server accepts up to 20 MB; stay under it with room for the form fields. */
const MAX_SAVED_BYTES = 19 * 1024 * 1024;
export const STILL_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

export interface StillResult {
  blob: Blob;
  width: number;
  height: number;
  quality: QualityReport;
  landmarks: Landmark[];
  mesh: [number, number][] | null;
  modelVersion: string;
  exif: CameraExif | null;
  original: { width: number; height: number; bytes: number; mime: string; scaled: boolean };
  /** The view the checks were run for. With view "auto" this is the best guess, or null when it can't be told. */
  view: ViewId | null;
  /** Detection output, kept so the checks can be run again when the clinician changes the view. */
  gate: { faces: NormLm[][]; blendshapes?: Record<string, number>; stats: ImageStats };
}

export class StillError extends Error {}

/**
 * Prepares an uploaded photo (for example from a DSLR) exactly like a live capture:
 * corrects its orientation, runs the same on-device landmark detection and the
 * quality checks that apply to a still, and re-encodes it from pixels so that
 * no metadata (GPS, serial numbers, file names) is stored with the record.
 */
export async function analyseStill(file: File, wanted: ViewId | "auto"): Promise<StillResult> {
  const type = file.type || guessType(file.name);
  if (/\.(cr2|cr3|nef|nrw|arw|raf|orf|rw2|dng|pef|srw)$/i.test(file.name)) {
    throw new StillError("This is a RAW camera file. Export it as a JPEG from the camera or your photo software, then upload the JPEG.");
  }
  if (!STILL_ACCEPT.split(",").includes(type)) throw new StillError("Please upload a JPEG, PNG, WebP or HEIC photo.");
  if (file.size > 60 * 1024 * 1024) throw new StillError("This photo is larger than 60 MB. Export it as a JPEG at normal quality and try again.");

  const buf = await file.arrayBuffer();
  const exif = type === "image/jpeg" ? readExif(buf) : null;

  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(new Blob([buf], { type }), { imageOrientation: "from-image" });
  } catch {
    throw new StillError(type.includes("hei")
      ? "This browser can't open HEIC photos. Open the page in Safari, or export the photo as a JPEG."
      : "This photo couldn't be opened. Check that the file isn't damaged, or export it again as a JPEG.");
  }

  const k = Math.min(1, MAX_LONG_SIDE / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const full = document.createElement("canvas");
  full.width = W; full.height = H;
  full.getContext("2d")!.drawImage(bmp, 0, 0, W, H);

  // Working copy for detection: the model works at low resolution, so a 1920 px copy is enough and much faster.
  const kw = Math.min(1, 1920 / Math.max(W, H));
  const work = document.createElement("canvas");
  work.width = Math.round(W * kw); work.height = Math.round(H * kw);
  work.getContext("2d")!.drawImage(full, 0, 0, work.width, work.height);
  bmp.close();

  const il = await getImageLandmarker();
  const res = il.detect(work);
  const faces = (res.faceLandmarks ?? []) as NormLm[][];
  const face = faces[0];

  // Pixel statistics on a 480 px copy, as in live capture.
  const ks = Math.min(1, 480 / W);
  const sc = document.createElement("canvas");
  sc.width = Math.round(W * ks); sc.height = Math.round(H * ks);
  const sctx = sc.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(work, 0, 0, sc.width, sc.height);
  const box = face
    ? { x0: Math.min(...face.map((p) => p.x)) * sc.width, y0: Math.min(...face.map((p) => p.y)) * sc.height, x1: Math.max(...face.map((p) => p.x)) * sc.width, y1: Math.max(...face.map((p) => p.y)) * sc.height }
    : { x0: sc.width * 0.25, y0: sc.height * 0.15, x1: sc.width * 0.75, y1: sc.height * 0.85 };
  const stats = computeImageStats(sctx.getImageData(0, 0, sc.width, sc.height), box);

  const blendshapes = blendshapeMap(res);
  const view = wanted !== "auto" ? wanted : guessView(face ? estimatePose(face, W, H) : null, blendshapes);
  const gate = { faces, blendshapes, stats };
  const checked = check(gate, view ?? "frontal", W, H);

  const blob = await encode(full);
  return {
    blob, width: W, height: H, ...checked, modelVersion: MODEL_VERSION, exif, view, gate,
    original: { width: Math.round(W / k), height: Math.round(H / k), bytes: file.size, mime: type, scaled: k < 1 },
  };
}

/** Runs the quality checks and landmark mapping again for another view, without re-reading the photo. */
export function recheck(r: StillResult, view: ViewId): StillResult {
  return { ...r, ...check(r.gate, view, r.width, r.height), view };
}

function check(g: StillResult["gate"], view: ViewId, W: number, H: number) {
  const face = g.faces[0];
  const quality = evaluateQuality({ view, frameW: W, frameH: H, faces: g.faces, blendshapes: g.blendshapes, stats: g.stats });
  const landmarks = face ? meshToLandmarks(face, view, W, H, quality.pose, quality.score) : [];
  const mesh = face ? face.map((q) => [q.x * W, q.y * H] as [number, number]) : null;
  return { quality, landmarks, mesh };
}

async function encode(c: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.92, 0.85, 0.78]) {
    const b: Blob = await new Promise((ok, err) => c.toBlob((x) => (x ? ok(x) : err(new StillError("The photo couldn't be prepared for saving."))), "image/jpeg", q));
    if (b.size <= MAX_SAVED_BYTES) return b;
  }
  throw new StillError("This photo is too detailed to save. Export it from the camera at a smaller size and try again.");
}

function guessType(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "heic" ? "image/heic" : ext === "heif" ? "image/heif" : "";
}
