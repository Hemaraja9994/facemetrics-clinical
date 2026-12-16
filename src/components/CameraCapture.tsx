"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { computeImageStats, evaluateQuality, type NormLm } from "@/lib/quality/gates";
import type { Landmark, QualityReport, ViewId } from "@/lib/types";
import { blendshapeMap, getImageLandmarker, getVideoLandmarker } from "@/lib/client/mediapipe";
import { meshToLandmarks, MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { VIEW_LABELS } from "@/lib/modules/registry";

export interface CaptureResult {
  blob: Blob;
  width: number;
  height: number;
  quality: QualityReport;
  landmarks: Landmark[];
  mesh: [number, number][] | null;
  modelVersion: string;
  overrideReason: string | null;
  camera: Record<string, unknown>;
}

/**
 * Guided photography (App Brief, component 1).
 * - Live MediaPipe mesh drives pose / distance / centring / expression checks.
 * - Pixel statistics drive lighting, shadow and blur checks.
 * - The capture button is enabled only when all required checks pass;
 *   "Capture anyway" needs a written reason, which is stored in the audit trail.
 * The stored photo is never mirrored (patient-side convention depends on it).
 */
export default function CameraCapture({ view, onCapture, dock, filmstrip }: { view: ViewId; onCapture: (r: CaptureResult) => Promise<void>; dock?: React.ReactNode; filmstrip?: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const statsCanvas = useRef<HTMLCanvasElement | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [report, setReport] = useState<QualityReport | null>(null);
  const [status, setStatus] = useState("Starting camera…");
  const [busy, setBusy] = useState(false);
  const [override, setOverride] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const lastFace = useRef<NormLm[] | null>(null);
  const [streak, setStreak] = useState(0);

  // Start camera
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) return;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setStatus("Loading landmark model…");
        await getVideoLandmarker();
        setStatus("");
      } catch (e) {
        setStatus(`Camera unavailable: ${(e as Error).message}. Allow camera access and use HTTPS.`);
      }
    })();
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing]);

  // Analysis loop (~8 fps)
  useEffect(() => {
    let raf = 0, last = 0, stop = false;
    const loop = async (t: number) => {
      if (stop) return;
      raf = requestAnimationFrame(loop);
      const v = videoRef.current;
      if (!v || v.readyState < 2 || t - last < 120) return;
      last = t;
      const lm = await getVideoLandmarker();
      const res = lm.detectForVideo(v, performance.now());
      const W = v.videoWidth, H = v.videoHeight;
      const faces = (res.faceLandmarks ?? []) as NormLm[][];
      lastFace.current = faces[0] ?? null;
      // pixel stats on a downscaled frame
      const sc = (statsCanvas.current ??= document.createElement("canvas"));
      const k = Math.min(1, 480 / W);
      sc.width = Math.round(W * k); sc.height = Math.round(H * k);
      const ctx = sc.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(v, 0, 0, sc.width, sc.height);
      let stats;
      const f = faces[0];
      if (f) {
        const xs = f.map((p) => p.x * sc.width), ys = f.map((p) => p.y * sc.height);
        stats = computeImageStats(ctx.getImageData(0, 0, sc.width, sc.height), { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
      } else {
        stats = computeImageStats(ctx.getImageData(0, 0, sc.width, sc.height), { x0: sc.width * 0.25, y0: sc.height * 0.15, x1: sc.width * 0.75, y1: sc.height * 0.85 });
      }
      const r = evaluateQuality({ view, frameW: W, frameH: H, faces, blendshapes: blendshapeMap(res), stats });
      setReport(r);
      setStreak((k) => (r.passed ? Math.min(k + 1, 99) : 0));
      drawOverlay(overlayRef.current, W, H, f, view);
    };
    raf = requestAnimationFrame(loop);
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [view]);

  const capture = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !report) return;
    if (!report.passed && !override.trim()) { setShowOverride(true); return; }
    setBusy(true);
    try {
      const W = v.videoWidth, H = v.videoHeight;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      c.getContext("2d")!.drawImage(v, 0, 0, W, H); // raw sensor orientation – NOT mirrored
      const blob: Blob = await new Promise((ok, err) => c.toBlob((b) => (b ? ok(b) : err(new Error("encode failed"))), "image/jpeg", 0.92));
      // Full-resolution landmark pass on the still image that will be measured
      const il = await getImageLandmarker();
      const res = il.detect(c);
      const mesh = res.faceLandmarks?.[0] as NormLm[] | undefined;
      const landmarks = mesh ? meshToLandmarks(mesh, view, W, H, report.pose, report.score) : [];
      const track = (v.srcObject as MediaStream | null)?.getVideoTracks()[0];
      const settings = track?.getSettings() ?? {};
      await onCapture({
        blob, width: W, height: H, quality: report, landmarks, mesh: mesh ? mesh.map((q) => [q.x * W, q.y * H] as [number, number]) : null, modelVersion: MODEL_VERSION,
        overrideReason: report.passed ? null : override.trim(),
        camera: { facingMode: settings.facingMode, width: settings.width, height: settings.height, frameRate: settings.frameRate, label: track?.label ?? null, userAgent: navigator.userAgent },
      });
    } finally {
      setBusy(false);
    }
  }, [report, override, view, onCapture]);

  const failing = report?.checks.filter((c) => !c.passed && c.severity === "required") ?? [];
  const topHint = failing.find((c) => c.hint)?.hint ?? failing[0]?.label;
  const accepted = !!report?.passed && streak >= 5;
  const reason = failing[0]?.label;
  const pill = status ? { t: status, k: "wait" } : !report ? { t: "Hold — checking pose", k: "wait" } : accepted ? { t: "View accepted", k: "ok" } : report.passed ? { t: "Hold — checking pose", k: "wait" } : { t: `Not accepted: ${reason ? reason.toLowerCase() : "check the guide"}`, k: "bad" };

  return (
    <div className="space-y-3">
      <div className="relative h-[66dvh] overflow-hidden bg-black md:h-[74dvh]" style={{ borderRadius: "var(--r-stage)", boxShadow: "inset 0 1px 0 var(--highlight), var(--shadow)", border: "1px solid var(--stroke)" }}>
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-contain" style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }} />
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }} />
        {/* one-line coaching at the top, never a paragraph over the face */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3">
          <span className="chip glass-strong shrink-0">{VIEW_LABELS[view]}</span>
          <button onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="chip glass-strong min-h-[44px]" title="Switch camera">Switch</button>
        </div>
        {topHint && !status && !accepted && <p role="status" className="paper absolute inset-x-3 top-16 mx-auto w-fit max-w-[calc(100%-24px)] truncate px-4 py-2 text-center text-base font-semibold">{topHint}</p>}
        {/* acceptance pill + physical shutter in the thumb zone */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4">
          <span role="status" aria-live="polite" className={`paper px-5 py-2 text-sm font-semibold ${pill.k === "ok" ? "!bg-[#e6f7ef] !text-[#0d4f37]" : pill.k === "bad" ? "!bg-[#fdecee] !text-[#6d1d23]" : ""}`}>{pill.t}</span>
          <button onClick={capture} disabled={busy || !report} data-ready={accepted} className="shutter" aria-label={accepted ? "Capture photograph" : "Capture anyway (reason required)"}>
            <span className="sr-only">{busy ? "Saving" : "Capture"}</span>
          </button>
        </div>
        {busy && <div className="edge-progress absolute inset-x-0 top-0 h-1" />}
      </div>

      {dock}

      {showOverride && !report?.passed && (
        <div className="glass space-y-2 p-4 text-sm">
          <label className="label" htmlFor="override">Reason for keeping a photo that failed checks (stored in the audit trail)</label>
          <input id="override" value={override} onChange={(e) => setOverride(e.target.value)} className="input" placeholder="e.g. post-op dressing prevents neutral pose" />
          <p className="text-xs text-[var(--text-muted)]">Then press the shutter again.</p>
        </div>
      )}

      {filmstrip}

      <details className="glass p-4 text-sm">
        <summary className="cursor-pointer font-semibold text-[var(--paper)]">All checks {report ? <span className="num ml-1 text-[var(--text-muted)]">· quality {report.score}%</span> : null}</summary>
        <ul className="mt-2 divide-y divide-[var(--stroke)]">
          {(report?.checks ?? []).map((c) => (
            <li key={c.id} className="flex items-start gap-2 py-2">
              <span className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full ${c.passed ? "bg-[var(--ok)]" : c.severity === "required" ? "bg-[var(--danger)]" : "bg-[var(--gold)]"}`} />
              <span className="flex-1">{c.label}
                {c.value !== undefined && <span className="num ml-1 text-[var(--text-faint)]">({c.value}{c.target ? `; target ${c.target}` : ""})</span>}
                {!c.passed && c.hint && <span className="block text-[var(--text-muted)]">{c.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[var(--text-faint)]">Landmark detection runs on this device. Rear camera on a tripod at a fixed distance, plain background, even diffuse light, no wide-angle selfie geometry.</p>
      </details>
    </div>
  );
}

/** Face-outline guide, midline and Frankfort-horizontal reference line, plus key detected points. */
function drawOverlay(canvas: HTMLCanvasElement | null, W: number, H: number, f: NormLm[] | undefined, view: ViewId) {
  if (!canvas) return;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = Math.max(2, W / 600);
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  if (view.includes("lateral")) {
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, H * 0.24, H * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, H * 0.22, H * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2, H * 0.15); ctx.lineTo(W / 2, H * 0.85); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(61,204,199,0.8)";
  ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.44); ctx.lineTo(W * 0.8, H * 0.44); ctx.stroke(); // approx. FH / eye level guide
  ctx.setLineDash([]);
  if (!f) return;
  ctx.fillStyle = "rgba(61,204,199,0.95)";
  for (const i of [4, 2, 168, 9, 152, 133, 362, 33, 263, 129, 358, 61, 291, 0, 17]) {
    const p = f[i]; if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x * W, p.y * H, Math.max(3, W / 400), 0, Math.PI * 2); ctx.fill();
  }
}
