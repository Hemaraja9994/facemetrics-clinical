"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import CameraCapture, { type CaptureResult } from "@/components/CameraCapture";
import { PageHero } from "@/components/ui";
import { ViewGlyph } from "@/components/graphics";
import { api } from "@/lib/client/api";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { ViewId } from "@/lib/types";

export default function CapturePage() {
  const { id, view } = useParams<{ id: string; view: ViewId }>();
  const router = useRouter();
  const [err, setErr] = useState("");

  const onCapture = useCallback(async (r: CaptureResult) => {
    setErr("");
    try {
      const fd = new FormData();
      fd.set("session_id", id); fd.set("view", view);
      fd.set("file", new File([r.blob], `${view}.jpg`, { type: "image/jpeg" }));
      fd.set("width", String(r.width)); fd.set("height", String(r.height));
      fd.set("quality_json", JSON.stringify(r.quality)); fd.set("quality_passed", String(r.quality.passed));
      if (r.overrideReason) fd.set("override_reason", r.overrideReason);
      fd.set("camera_json", JSON.stringify(r.camera));
      const img = await api<{ id: string }>("/api/images", { method: "POST", body: fd });
      if (r.landmarks.length) {
        const ls = await api<{ id: string }>(`/api/images/${img.id}/landmarks`, { method: "POST", json: { landmarks: r.landmarks, mesh: r.mesh ?? undefined, source: "auto", model_version: r.modelVersion } });
        await api(`/api/images/${img.id}/measurements`, { method: "POST", json: { landmark_set_id: ls.id, calibration: { kind: "none" } } });
      }
      router.push(`/images/${img.id}`);
    } catch (e) { setErr((e as Error).message); }
  }, [id, view, router]);

  return (
    <div className="space-y-3 md:space-y-4">
      {/* On a phone the camera gets the whole screen; the title bar already names the step */}
      <div className="hidden md:block"><PageHero icon={<ViewGlyph view={view} className="size-8" />} title="Guided photography" subtitle={VIEW_LABELS[view]} /></div>
      {err && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <CameraCapture view={view} onCapture={onCapture} />
    </div>
  );
}
