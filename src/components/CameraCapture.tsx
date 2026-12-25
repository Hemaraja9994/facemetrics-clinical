"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { computeImageStats, evaluateQuality, type NormLm } from "@/lib/quality/gates";
import type { Landmark, QualityReport, ViewId } from "@/lib/types";
import { blendshapeMap, getImageLandmarker, getVideoLandmarker } from "@/lib/client/mediapipe";
import { meshToLandmarks, MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { VIEW_LABELS } from "@/lib/modules/registry";
import { detectCard } from "@/lib/calibration/card";
import { Camera, Mic, MicOff, SwitchCamera } from "lucide-react";
import { QualityChecklist, QualityMeter } from "@/components/QualityChecklist";
import dynamic from "next/dynamic";
import { isChunkLoadError, reloadForNewVersion } from "@/lib/client/newVersion";
import { useVoiceCommands } from "@/lib/client/voice";
import type { VoiceCommand } from "@/lib/voice";

const PoseGuide3D = dynamic(() => import("@/components/pose/PoseGuide3D"), { ssr: false });

const CAMERA_KEY = "fm.camera";
const MIRROR_KEY = "fm.mirrorPreview";
/** Camera names that point away from the operator (rear cameras) or are a DSLR or capture card seen from behind. */
const NOT_SELFIE = /back|rear|environment|capture|cam link|hdmi|eos|nikon|sony|fujifilm|lumix|olympus|gopro|webcam utility/i;
const noSubscribe = () => () => {};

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
 * The live preview is mirrored like a selfie for front and laptop cameras, so moving right moves right on screen.
 * The stored photo and its landmarks are never mirrored: the patient's right stays on the photo's left,
 * as in standard clinical photographs, and every left/right label names the patient's true side.
 */
export default function CameraCapture({ view, onCapture, ghostSrc, onNextView, onMeasure }: {
  view: ViewId;
  onCapture: (r: CaptureResult) => Promise<void>;
  ghostSrc?: string | null;
  onNextView?: () => void;
  onMeasure?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const statsCanvas = useRef<HTMLCanvasElement | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  // A chosen camera (for example a DSLR through its maker's webcam utility or an HDMI capture card).
  // "" means the device's own camera, chosen by facing direction. Remembered on this device.
  // null until the remembered choice has been read, so the camera starts once, with the right input.
  const stored = useSyncExternalStore(noSubscribe, () => localStorage.getItem(CAMERA_KEY) ?? "", () => null);
  const [chosen, setDeviceId] = useState<string | null>(null);
  const deviceId = chosen ?? stored;
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([]);
  // What the open camera says about itself, to decide whether it faces the person in front of the screen.
  const [track, setTrack] = useState<{ facing: string; label: string } | null>(null);
  const storedMirror = useSyncExternalStore(noSubscribe, () => localStorage.getItem(MIRROR_KEY) ?? "", () => "");
  const [mirrorChoice, setMirrorChoice] = useState<string | null>(null);
  const mirrorPref = mirrorChoice ?? storedMirror;
  const [report, setReport] = useState<QualityReport | null>(null);
  const [status, setStatus] = useState("Starting camera…");
  const [busy, setBusy] = useState(false);
  const [override, setOverride] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [captureErr, setCaptureErr] = useState("");
  const overrideRef = useRef<HTMLInputElement>(null);
  const lastFace = useRef<NormLm[] | null>(null);
  const [card, setCard] = useState<"none" | "found" | "tilted">("none");
  const cardCanvas = useRef<HTMLCanvasElement | null>(null);
  const [ghostPref, setGhostPref] = useState(true);
  const ghostOn = ghostPref && !!ghostSrc;
  const [ghostOpacity, setGhostOpacity] = useState(0.35);
  const [autoShutter, setAutoShutter] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const passSince = useRef<number | null>(null);

  // Start camera
  useEffect(() => {
    if (deviceId === null) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      try {
        const open = (id: string) => navigator.mediaDevices.getUserMedia({
          // A chosen camera is asked for its highest resolution; the device's own camera for full HD.
          video: id ? { deviceId: { exact: id }, width: { ideal: 3840 }, height: { ideal: 2160 } } : { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        try {
          stream = await open(deviceId);
        } catch (e) {
          if (!deviceId) throw e;
          // The remembered camera is unplugged or busy: fall back to the device's own camera.
          localStorage.removeItem(CAMERA_KEY);
          setDeviceId("");
          return;
        }
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        void listCameras(setDevices);
        const t = stream.getVideoTracks()[0];
        setTrack({ facing: String(t?.getSettings().facingMode ?? ""), label: t?.label ?? "" });
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setStatus("Loading landmark model…");
        await getVideoLandmarker();
        setStatus("");
      } catch (e) {
        if (isChunkLoadError(e)) {
          // This page was opened before an update; a fresh load picks up the new files.
          setStatus(reloadForNewVersion() ? "FaceMetrics has been updated. Reloading…" : "FaceMetrics has been updated. Please reload this page.");
          return;
        }
        setStatus(`Camera unavailable: ${(e as Error).message}. Allow camera access and use HTTPS.`);
      }
    })();
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, deviceId]);

  // Notice cameras being plugged in or out (a DSLR switched on, a capture card connected).
  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const on = () => void listCameras(setDevices);
    md.addEventListener("devicechange", on);
    return () => md.removeEventListener("devicechange", on);
  }, []);

  const chooseCamera = (id: string) => {
    if (id) localStorage.setItem(CAMERA_KEY, id); else localStorage.removeItem(CAMERA_KEY);
    setStatus("Starting camera…");
    setReport(null);
    setDeviceId(id);
  };
  // Mirror front and laptop cameras (they face the person at the screen); never a rear camera, DSLR or capture card.
  const autoMirror = track ? (track.facing === "user" || (track.facing !== "environment" && !NOT_SELFIE.test(track.label))) : facing === "user" && !deviceId;
  const mirrored = mirrorPref === "on" ? true : mirrorPref === "off" ? false : autoMirror;
  const setMirror = (on: boolean) => {
    const v = on === autoMirror ? "" : on ? "on" : "off";
    if (v) localStorage.setItem(MIRROR_KEY, v); else localStorage.removeItem(MIRROR_KEY);
    setMirrorChoice(v);
  };

  // Analysis loop (~8 fps)
  useEffect(() => {
    let raf = 0, last = 0, lastCard = 0, stop = false;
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
      drawOverlay(overlayRef.current, W, H, f, view);
      // Look for the printed calibration card about once a second, on an 800-pixel frame.
      if (t - lastCard > 1000) {
        lastCard = t;
        const cc = (cardCanvas.current ??= document.createElement("canvas"));
        const kc = Math.min(1, 800 / W);
        cc.width = Math.round(W * kc); cc.height = Math.round(H * kc);
        const c2 = cc.getContext("2d", { willReadFrequently: true })!;
        c2.drawImage(v, 0, 0, cc.width, cc.height);
        const found = detectCard(c2.getImageData(0, 0, cc.width, cc.height).data, cc.width, cc.height);
        setCard(found ? (found.tilted ? "tilted" : "found") : "none");
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [view]);

  const capture = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !report) return;
    if (!report.passed && !override.trim()) {
      // Ask for the reason right under the button, where it can be seen on a phone.
      setShowOverride(true);
      requestAnimationFrame(() => { overrideRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); overrideRef.current?.focus(); });
      return;
    }
    setBusy(true);
    setCaptureErr("");
    try {
      const W = v.videoWidth, H = v.videoHeight;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      c.getContext("2d")!.drawImage(v, 0, 0, W, H); // raw sensor orientation – NOT mirrored
      const blob: Blob = await new Promise((ok, err) => c.toBlob((b) => (b ? ok(b) : err(new Error("encode failed"))), "image/jpeg", 0.92));
      // Full-resolution landmark pass on the still image that will be measured
      // A failed landmark pass still saves the photo; landmarks can then be placed by hand.
      let mesh: NormLm[] | undefined;
      try { mesh = (await getImageLandmarker()).detect(c).faceLandmarks?.[0] as NormLm[] | undefined; } catch { mesh = undefined; }
      const landmarks = mesh ? meshToLandmarks(mesh, view, W, H, report.pose, report.score) : [];
      const track = (v.srcObject as MediaStream | null)?.getVideoTracks()[0];
      const settings = track?.getSettings() ?? {};
      await onCapture({
        blob, width: W, height: H, quality: report, landmarks, mesh: mesh ? mesh.map((q) => [q.x * W, q.y * H] as [number, number]) : null, modelVersion: MODEL_VERSION,
        overrideReason: report.passed ? null : override.trim(),
        camera: { source: deviceId ? "live_external" : "live", facingMode: settings.facingMode, width: settings.width, height: settings.height, frameRate: settings.frameRate, label: track?.label ?? null, userAgent: navigator.userAgent },
      });
    } catch (e) {
      setCaptureErr(`The photo was not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }, [report, override, view, onCapture, deviceId]);

  const failing = report?.checks.filter((c) => !c.passed && c.severity === "required") ?? [];
  const topHint = failing.find((c) => c.hint)?.hint;

  useEffect(() => {
    if (!autoShutter || busy || !report?.passed) { passSince.current = null; return; }
    if (passSince.current === null) passSince.current = Date.now();
    const t = window.setInterval(() => {
      const elapsed = Date.now() - (passSince.current ?? Date.now());
      const left = Math.max(0, 3 - Math.floor(elapsed / 1000));
      setCountdown(left);
      if (elapsed >= 3000) { passSince.current = null; setCountdown(null); void capture(); }
    }, 200);
    return () => window.clearInterval(t);
  }, [autoShutter, busy, report?.passed, capture]);

  const onVoice = (cmd: VoiceCommand) => {
    if (cmd === "capture" || cmd === "save") void capture();
    else if (cmd === "next_view") onNextView?.();
    else if (cmd === "retake") { setShowOverride(false); setOverride(""); }
    else if (cmd === "measure") onMeasure?.();
    else if (cmd === "stop") setVoiceOn(false);
  };
  const voice = useVoiceCommands(onVoice, voiceOn);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      {/* self-start: in the two-column (desktop) layout the grid would otherwise stretch this frame to the side
          panel's height, leaving black below the video and stretching the guide overlay over it. */}
      <div className="relative -mx-4 -mt-2 self-start overflow-hidden bg-black shadow-[0_12px_32px_rgba(76,60,196,0.12)] md:mx-0 md:mt-0 md:rounded-[24px] lg:sticky lg:top-4">
        {/* The overlay sits in the same box as the video, so its guides and landmark dots line up at any window size. */}
        <div className="relative">
          <video ref={videoRef} playsInline muted className="block w-full" style={{ transform: mirrored ? "scaleX(-1)" : undefined }} />
          {ghostOn && ghostSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ghostSrc} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ opacity: ghostOpacity, transform: mirrored ? "scaleX(-1)" : undefined }} />
          )}
          <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" style={{ transform: mirrored ? "scaleX(-1)" : undefined }} />
          {countdown !== null && autoShutter && report?.passed && (
            <div className="absolute inset-0 grid place-items-center bg-black/25 text-6xl font-bold text-white" aria-live="assertive">{countdown || "•"}</div>
          )}
        </div>
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between rounded-full bg-[#3b1d9e]/90 px-3 py-2 text-sm text-white">
          <span className="font-semibold">{VIEW_LABELS[view]}</span>
          <span>{report ? `Quality ${report.score}%` : "…"}</span>
        </div>
        {card !== "none" && (
          <div className={`absolute right-3 top-14 rounded-full px-3 py-1 text-xs font-semibold text-white ${card === "found" ? "bg-emerald-700/90" : "bg-[#c2410c]/90"}`} role="status">
            {card === "found" ? "Calibration card found" : "Card tilted: hold it flat to the camera"}
          </div>
        )}
        {(status || topHint) && (
          <div className={`absolute bottom-0 left-0 right-0 px-4 py-3 text-center text-lg font-semibold ${status ? "bg-[#3b1d9e]/85 text-white" : "bg-[#c2410c] text-white"}`}>
            {status || topHint}
          </div>
        )}
      </div>

      <aside className="card min-w-0 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <button onClick={capture} disabled={busy || !report} className={`min-h-11 flex-1 rounded-full px-4 py-3 text-base font-semibold text-white disabled:opacity-50 ${report?.passed ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#5a5470]"}`}>
            {busy ? "Saving…" : report?.passed ? "Capture" : showOverride ? "Save with this reason" : "Capture anyway…"}
          </button>
          {!deviceId && <button onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="btn-secondary" title="Switch camera"><SwitchCamera className="size-4" aria-hidden /> Switch camera</button>}
        </div>
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" className="mt-0.5 size-4 accent-[#5b30d9]" checked={autoShutter} onChange={(e) => setAutoShutter(e.target.checked)} />
          <span><span className="font-semibold text-ink">Auto-shutter when quality checks pass</span><span className="block text-muted">A 3-second countdown starts once every required check is green. Useful when gloved.</span></span>
        </label>
        {voice.supported ? (
          <button type="button" className={voiceOn ? "btn-primary w-full" : "btn-secondary w-full"} onClick={() => setVoiceOn(!voiceOn)}>
            {voiceOn ? <Mic className="size-4" aria-hidden /> : <MicOff className="size-4" aria-hidden />}
            {voiceOn ? (voice.listening ? "Listening: capture, next view, retake, measure" : "Starting microphone…") : "Hands-free voice commands"}
          </button>
        ) : (
          <p className="text-xs text-muted">Voice commands need a browser with speech recognition. Use the buttons above instead.</p>
        )}
        {voiceOn && voice.heard && <p className="text-xs text-muted">Heard: {voice.heard}</p>}
        {ghostSrc && (
          <div className="space-y-1 rounded-2xl bg-[#f6f3fc] p-3 text-xs">
            <label className="flex items-center gap-2 font-semibold text-ink">
              <input type="checkbox" checked={ghostOn} onChange={(e) => setGhostPref(e.target.checked)} /> Ghost overlay of the earlier photo
            </label>
            <label className="block">Opacity
              <input type="range" min={0.1} max={0.7} step={0.05} value={ghostOpacity} onChange={(e) => setGhostOpacity(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <p className="text-muted">Match the live face to the faint earlier photo so follow-up framing and pose stay the same.</p>
          </div>
        )}
        {showOverride && !report?.passed && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
            <label htmlFor="override-reason" className="block font-medium">Why are you saving a photo that failed the quality checks? This is recorded in the audit trail.</label>
            <input id="override-reason" ref={overrideRef} value={override} onChange={(e) => setOverride(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void capture(); }}
              className="input mt-2" placeholder="e.g. post-op dressing prevents neutral pose" enterKeyHint="done" />
            <p className="mt-1.5 text-xs text-muted">Type a reason, then press Save with this reason.</p>
          </div>
        )}
        {captureErr && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{captureErr}</p>}
        {devices.length > 0 && (
          <label className="block text-xs font-semibold text-muted">
            <span className="mb-1 flex items-center gap-1.5"><Camera className="size-3.5" aria-hidden /> Camera</span>
            <select className="input" value={deviceId ?? ""} onChange={(e) => chooseCamera(e.target.value)} aria-label="Camera to use">
              <option value="">This device&apos;s camera</option>
              {devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
            <span className="mt-1 block font-normal">A DSLR shows here when it is connected by its maker&apos;s webcam software or an HDMI capture card.</span>
          </label>
        )}
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" className="mt-0.5 size-4 accent-[#5b30d9]" checked={mirrored} onChange={(e) => setMirror(e.target.checked)} />
          <span><span className="font-semibold text-ink">Mirror the live view, like a selfie</span><span className="block text-muted">Only the screen is mirrored. Saved photos keep the patient&apos;s right side on the left, as in clinical photographs, so measurements name the correct side.</span></span>
        </label>
        <details open className="group min-w-0 rounded-2xl">
          <summary className="cursor-pointer select-none text-sm font-semibold text-brand-deep">3D position guide</summary>
          <PoseGuide3D view={view} live={report?.pose ?? null} showLive mirrored={mirrored} className="mt-2" />
        </details>
        {report && <QualityMeter report={report} />}
        <QualityChecklist report={report} />
        <p className="text-xs text-muted">Landmark detection runs on this device. Use the rear camera on a tripod at a fixed distance, with a plain background and even, diffuse lighting.</p>
      </aside>
    </div>
  );
}

/** All video inputs, with readable names. Names are only available once camera access has been granted. */
async function listCameras(set: (d: { id: string; label: string }[]) => void) {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const cams = all.filter((d) => d.kind === "videoinput" && d.deviceId);
    set(cams.map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` })));
  } catch { set([]); }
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
  ctx.strokeStyle = "rgba(56,189,248,0.8)";
  ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.44); ctx.lineTo(W * 0.8, H * 0.44); ctx.stroke(); // approx. FH / eye level guide
  ctx.setLineDash([]);
  if (!f) return;
  ctx.fillStyle = "rgba(34,197,94,0.9)";
  for (const i of [4, 2, 168, 9, 152, 133, 362, 33, 263, 129, 358, 61, 291, 0, 17]) {
    const p = f[i]; if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x * W, p.y * H, Math.max(3, W / 400), 0, Math.PI * 2); ctx.fill();
  }
}
