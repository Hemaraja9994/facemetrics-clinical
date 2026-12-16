"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import CameraCapture, { type CaptureResult } from "@/components/CameraCapture";
import PhotoUpload from "@/components/PhotoUpload";
import { PageHero } from "@/components/ui";
import { ViewGlyph } from "@/components/graphics";
import { savePhoto } from "@/lib/client/savePhoto";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { ViewId } from "@/lib/types";
import dynamic from "next/dynamic";

const PoseGuide3D = dynamic(() => import("@/components/pose/PoseGuide3D"), { ssr: false });

export default function CapturePage() {
  const { id, view } = useParams<{ id: string; view: ViewId }>();
  const router = useRouter();
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"camera" | "upload">("camera");

  const onCapture = useCallback(async (r: CaptureResult) => {
    setErr("");
    try {
      const imageId = await savePhoto(id, view, r);
      router.push(`/images/${imageId}`);
    } catch (e) {
      setErr((e as Error).message);
      throw e; // the capture panel also shows it beside its button, where it can be seen on a phone
    }
  }, [id, view, router]);

  return (
    <div className="space-y-3 md:space-y-4">
      {/* On a phone the camera gets the whole screen; the title bar already names the step */}
      <div className="hidden md:block"><PageHero icon={<ViewGlyph view={view} className="size-8" />} title="Guided photography" subtitle={VIEW_LABELS[view]} /></div>
      <div className="seg" role="group" aria-label="How to add this photo">
        <button type="button" aria-pressed={mode === "camera"} onClick={() => setMode("camera")}>Live camera</button>
        <button type="button" aria-pressed={mode === "upload"} onClick={() => setMode("upload")}>Upload photo (DSLR)</button>
      </div>
      {err && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      {mode === "camera" ? <CameraCapture view={view} onCapture={onCapture} /> : (
        <>
          <section className="card">
            <h2 className="h2 mb-2">Position the patient like this</h2>
            <PoseGuide3D view={view} className="mx-auto max-w-md" />
          </section>
          <PhotoUpload view={view} onSave={onCapture} />
        </>
      )}
    </div>
  );
}
