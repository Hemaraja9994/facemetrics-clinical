"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import CameraCapture, { type CaptureResult } from "@/components/CameraCapture";
import PhotoUpload from "@/components/PhotoUpload";
import { PageHero } from "@/components/ui";
import { ViewGlyph } from "@/components/graphics";
import { savePhoto } from "@/lib/client/savePhoto";
import { MODULE_BY_ID, moduleViews, PHOTO_PREPARATION, VIEW_LABELS } from "@/lib/modules/registry";
import type { ModuleId, ViewId } from "@/lib/types";
import { api } from "@/lib/client/api";
import { resolvePhotoSrc } from "@/lib/client/localPhotos";
import { MiniCompass } from "@/components/compass/FaceCompass";
import dynamic from "next/dynamic";

const PoseGuide3D = dynamic(() => import("@/components/pose/PoseGuide3D"), { ssr: false });

export default function CapturePage() {
  const { id, view } = useParams<{ id: string; view: ViewId }>();
  const router = useRouter();
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"camera" | "upload">("camera");
  const [sess, setSess] = useState<{ session: { module: ModuleId; subject_id: string }; images: { id: string; view: ViewId }[] } | null>(null);
  const [ghostSrc, setGhostSrc] = useState<string | null>(null);
  useEffect(() => { api<{ session: { module: ModuleId; subject_id: string }; images: { id: string; view: ViewId }[] }>(`/api/sessions/${id}`).then(setSess).catch(() => {}); }, [id]);
  useEffect(() => {
    if (!sess) return;
    let alive = true;
    (async () => {
      try {
        const sub = await api<{ sessions: { id: string }[] }>(`/api/subjects/${sess.session.subject_id}`);
        for (const s of [...sub.sessions].reverse()) {
          if (s.id === id) continue;
          const other = await api<{ images: { id: string; view: ViewId }[] }>(`/api/sessions/${s.id}`);
          const match = [...other.images].reverse().find((i) => i.view === view);
          if (match) {
            const src = await resolvePhotoSrc(match.id);
            if (alive) setGhostSrc(src);
            return;
          }
        }
      } catch { /* no earlier photo */ }
    })();
    return () => { alive = false; };
  }, [sess, id, view]);
  const mod = sess ? MODULE_BY_ID[sess.session.module] : null;
  const views = mod ? moduleViews(mod) : [];
  const nextView = views[views.indexOf(view) + 1];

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
      {mode === "camera" ? <CameraCapture view={view} onCapture={onCapture} ghostSrc={ghostSrc} onNextView={nextView ? () => router.push(`/sessions/${id}/capture/${nextView}`) : undefined} onMeasure={() => router.push(`/sessions/${id}`)} /> : (
        <>
          <section className="card">
            <h2 className="h2 mb-2">Position the patient like this</h2>
            <PoseGuide3D view={view} className="mx-auto max-w-md" />
          </section>
          <PhotoUpload view={view} onSave={onCapture} />
        </>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {mod && sess && <section className="card"><MiniCompass sessionId={id} views={moduleViews(mod)} current={view} images={sess.images} /></section>}
        <details className="card prep-tips">
          <summary className="cursor-pointer font-semibold text-ink">Before any photograph</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">{PHOTO_PREPARATION.map((t) => <li key={t}>{t}</li>)}</ul>
          {mod && <p className="mt-2 text-xs text-muted">{mod.name}: {mod.framing.format.toLowerCase()} framing at {mod.framing.ratio}. {mod.framing.crop}</p>}
        </details>
      </div>
    </div>
  );
}
