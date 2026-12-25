"use client";

import type { CaptureResult } from "@/components/CameraCapture";
import { api } from "@/lib/client/api";
import type { ViewId } from "@/lib/types";
import { putLocalPhoto } from "@/lib/client/localPhotos";


/**
 * Saves one photo into a session with its quality report, automatic landmarks and a first
 * (uncalibrated) measurement set. Used by live capture, photo upload and retrospective import.
 * `takenAt` is only sent for imported earlier photos.
 */
export async function savePhoto(sessionId: string, view: ViewId, r: CaptureResult, takenAt?: string): Promise<string> {
  let local = false;
  try {
    const s = await api<{ photo_storage?: string }>("/api/settings");
    local = s.photo_storage === "local";
  } catch { local = false; }
  const fd = new FormData();
  fd.set("session_id", sessionId); fd.set("view", view);
  fd.set("width", String(r.width)); fd.set("height", String(r.height));
  fd.set("quality_json", JSON.stringify(r.quality)); fd.set("quality_passed", String(r.quality.passed));
  if (r.overrideReason) fd.set("override_reason", r.overrideReason);
  fd.set("camera_json", JSON.stringify(r.camera));
  if (takenAt) fd.set("captured_at", takenAt);
  if (local) fd.set("storage", "local");
  else fd.set("file", new File([r.blob], `${view}.jpg`, { type: "image/jpeg" }));
  const img = await api<{ id: string }>("/api/images", { method: "POST", body: fd });
  if (local) {
    await putLocalPhoto(img.id, r.blob);
  }
  if (r.landmarks.length) {
    const ls = await api<{ id: string }>(`/api/images/${img.id}/landmarks`, { method: "POST", json: { landmarks: r.landmarks, mesh: r.mesh ?? undefined, source: "auto", model_version: r.modelVersion } });
    await api(`/api/images/${img.id}/measurements`, { method: "POST", json: { landmark_set_id: ls.id, calibration: { kind: "none" } } });
  }
  return img.id;
}
