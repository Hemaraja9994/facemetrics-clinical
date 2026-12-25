"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import type { CaptureResult } from "@/components/CameraCapture";
import { QualityChecklist, QualityMeter } from "@/components/QualityChecklist";
import { describeCamera } from "@/lib/exif";
import { STILL_ACCEPT, StillError, type StillResult } from "@/lib/client/still";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { ViewId } from "@/lib/types";

const KEY_POINTS = [4, 2, 168, 9, 152, 133, 362, 33, 263, 129, 358, 61, 291, 0, 17];

function mb(n: number) { return `${(n / 1024 / 1024).toFixed(1)} MB`; }

/**
 * Upload a photo taken on a DSLR or any other camera into one view of the session.
 * The photo is checked on this device with the same landmark detection and quality
 * checks as live capture, then saved without its file metadata.
 */
export default function PhotoUpload({ view, onSave }: { view: ViewId; onSave: (r: CaptureResult) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [res, setRes] = useState<StillResult | null>(null);
  const [url, setUrl] = useState("");
  const [override, setOverride] = useState("");
  const [showOverride, setShowOverride] = useState(false);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function read(file: File) {
    setErr(""); setRes(null); setOverride(""); setShowOverride(false);
    setBusy("Checking the photo on this device…");
    try {
      const { analyseStill } = await import("@/lib/client/still");
      const r = await analyseStill(file, view);
      setUrl(URL.createObjectURL(r.blob));
      setRes(r);
    } catch (e) {
      setErr(e instanceof StillError ? e.message : `This photo couldn't be checked: ${(e as Error).message}`);
    } finally { setBusy(""); }
  }

  async function save() {
    if (!res) return;
    if (!res.quality.passed && !override.trim()) { setShowOverride(true); return; }
    setBusy("Saving…");
    try {
      await onSave({
        blob: res.blob, width: res.width, height: res.height, quality: res.quality, landmarks: res.landmarks, mesh: res.mesh,
        modelVersion: res.modelVersion, overrideReason: res.quality.passed ? null : override.trim(),
        camera: { source: "upload", exif: res.exif, original: res.original, userAgent: navigator.userAgent },
      });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }

  const failing = res?.quality.checks.filter((c) => !c.passed && c.severity === "required") ?? [];
  const cameraText = describeCamera(res?.exif);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <div
          className="drop-zone" data-over={over || undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) void read(f); }}
        >
          <ImageUp className="size-6 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{res ? "Drop a different photo here" : `Drop the ${VIEW_LABELS[view].toLowerCase()} photo here`}</p>
            <p className={`text-xs text-muted ${res ? "hidden lg:block" : ""}`}>A JPEG from a DSLR or any camera (PNG, WebP and HEIC also work). It is checked on this device, and its location and other file details are not saved.</p>
          </div>
          <button type="button" className={`btn-secondary ${res ? "hidden lg:inline-flex" : ""}`} disabled={!!busy} onClick={() => input.current?.click()}>Choose photo</button>
          <input ref={input} type="file" accept={STILL_ACCEPT} className="sr-only" tabIndex={-1} aria-label={`Choose the ${VIEW_LABELS[view]} photo`}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
        </div>

        <div aria-live="polite">
          {busy && <p className="flex items-center gap-2 text-sm text-ink"><Loader2 className="size-4 animate-spin text-brand" aria-hidden />{busy}</p>}
          {err && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
        </div>

        {res && url && (
          <figure className="overflow-hidden rounded-[24px] bg-black shadow-[0_12px_32px_rgba(76,60,196,0.12)]">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of an object URL */}
              <img src={url} alt={`Uploaded ${VIEW_LABELS[view]} photo`} className="block w-full" />
              {res.mesh && (
                <svg viewBox={`0 0 ${res.width} ${res.height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
                  {KEY_POINTS.map((i) => res.mesh![i] && <circle key={i} cx={res.mesh![i][0]} cy={res.mesh![i][1]} r={Math.max(4, res.width / 300)} fill="rgba(34,197,94,0.95)" stroke="white" strokeWidth={Math.max(1, res.width / 1200)} />)}
                </svg>
              )}
              <div className="absolute left-3 right-3 top-3 flex items-center justify-between rounded-full bg-[#3b1d9e]/90 px-3 py-2 text-sm text-white">
                <span className="font-semibold">{VIEW_LABELS[view]} · uploaded</span>
                <span>Quality {res.quality.score}%</span>
              </div>
            </div>
            <figcaption className="bg-white px-4 py-2.5 text-xs text-muted">
              {cameraText ? <span className="font-semibold text-ink">{cameraText}</span> : "No camera details in this file"}
              {" · "}{res.original.width} × {res.original.height} px, {mb(res.original.bytes)}
              {res.original.scaled && ` · saved at ${res.width} × ${res.height} px`}
            </figcaption>
          </figure>
        )}
      </div>

      <aside className="card space-y-3">
        {res ? (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button onClick={save} disabled={!!busy} className={`min-h-11 flex-1 rounded-full px-4 py-3 text-base font-semibold text-white disabled:opacity-50 ${res.quality.passed ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#5a5470]"}`}>
                {busy === "Saving…" ? "Saving…" : res.quality.passed ? "Save photo" : "Save anyway…"}
              </button>
              <button className="btn-secondary" disabled={!!busy} onClick={() => input.current?.click()}>Choose another</button>
            </div>
            {!res.quality.passed && failing.length > 0 && <p className="text-sm text-[#c2410c]">{failing.length} check{failing.length > 1 ? "s" : ""} not met. Retake the photo, or save it with a reason.</p>}
            <QualityMeter report={res.quality} />
            {showOverride && !res.quality.passed && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
                <label className="block font-medium">Reason for accepting a photo that failed quality checks (recorded in audit trail)</label>
                <input value={override} onChange={(e) => setOverride(e.target.value)} className="input mt-2" placeholder="e.g. post-op dressing prevents neutral pose" />
              </div>
            )}
            <QualityChecklist report={res.quality} />
          </>
        ) : (
          <div className="space-y-2 text-sm">
            <h2 className="h2">Using a DSLR</h2>
            <p>Take the photo on the camera, copy it to this computer, then drop it here. Each view has its own slot.</p>
            <p className="text-muted">FaceMetrics finds the landmarks and runs the same quality checks as live capture. For millimetre values, keep a ruler or scale sticker in the facial plane, then set the scale on the next screen.</p>
            <p className="text-muted">RAW files (CR3, NEF, ARW and others) need to be exported as JPEG first.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
