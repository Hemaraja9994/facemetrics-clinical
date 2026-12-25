"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHero } from "@/components/ui";
import { api } from "@/lib/client/api";
import { blendshapeMap, getImageLandmarker, getVideoLandmarker } from "@/lib/client/mediapipe";
import { dynamicMetrics, ZERO_DYNAMIC, type DynamicMetrics, type DynamicSimSliders } from "@/lib/dynamic";
import { SIMULATION_WATERMARK } from "@/lib/legal";

export default function DynamicPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><DynamicInner /></Suspense>;
}

function DynamicInner() {
  const search = useSearchParams();
  const sessionId = search.get("session") ?? "";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState(false);
  const [metrics, setMetrics] = useState<DynamicMetrics | null>(null);
  const [sim, setSim] = useState<DynamicSimSliders>({ ...ZERO_DYNAMIC });
  const [split, setSplit] = useState(50);
  const [photo, setPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!live) return;
    let stream: MediaStream | null = null, stop = false, raf = 0;
    (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      const lm = await getVideoLandmarker();
      const loop = () => {
        if (stop) return;
        raf = requestAnimationFrame(loop);
        if (v.readyState < 2) return;
        const res = lm.detectForVideo(v, performance.now());
        const b = blendshapeMap(res);
        if (b) setMetrics(dynamicMetrics(b));
      };
      raf = requestAnimationFrame(loop);
    })().catch((e) => setErr((e as Error).message));
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [live]);

  async function onFile(file: File) {
    const url = URL.createObjectURL(file);
    setPhoto(url);
    const img = new Image(); img.src = url; await img.decode();
    const lm = await getImageLandmarker();
    const res = lm.detect(img);
    const b = blendshapeMap(res);
    if (b) setMetrics(dynamicMetrics(b));
  }

  async function save() {
    if (!sessionId) { setErr("Open this module from a session to save a counselling record."); return; }
    try {
      await api("/api/counselling", { method: "POST", json: { session_id: sessionId, kind: "dynamic", title: "Dynamic actions", notes, data: { metrics, sim }, include_in_report: true } });
      setMsg("Dynamic counselling record saved.");
    } catch (e) { setErr((e as Error).message); }
  }

  const lipScale = 1 + sim.lipVolume * 0.25;
  const browShift = sim.browLift * 12 + sim.foreheadFill * 8;

  return (
    <div className="space-y-4">
      <PageHero title="Dynamic actions" subtitle="Smile symmetry, commissure excursion and brow elevation from facial blendshapes, plus lip and forehead counselling sliders." />
      <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{SIMULATION_WATERMARK}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => setLive(true)}>Start live camera</button>
        <label className="btn-secondary cursor-pointer">Upload photo or still
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
        </label>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-2">
          {live && <video ref={videoRef} playsInline muted className="w-full rounded-2xl bg-black" />}
          {photo && (
            <div className="relative overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="Uploaded face" className="w-full" />
              <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="w-full origin-center" style={{ transform: `scale(${lipScale}) translateY(${-browShift}px)` }} />
              </div>
            </div>
          )}
          {photo && <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="w-full" />}
        </section>
        <section className="card space-y-3 text-sm">
          <h2 className="h2">Dynamic metrics</h2>
          {!metrics ? <p className="text-muted">Start the camera or upload a photo.</p> : (
            <dl className="grid grid-cols-2 gap-2">
              <div>Smile left <b>{metrics.smileLeft.toFixed(2)}</b></div>
              <div>Smile right <b>{metrics.smileRight.toFixed(2)}</b></div>
              <div>Smile symmetry <b>{(metrics.smileSymmetry * 100).toFixed(0)}%</b></div>
              <div>Commissure excursion <b>{metrics.commissureExcursion.toFixed(2)}</b></div>
              <div>Brow left <b>{metrics.browElevationLeft.toFixed(2)}</b></div>
              <div>Brow right <b>{metrics.browElevationRight.toFixed(2)}</b></div>
              <div>Brow symmetry <b>{(metrics.browSymmetry * 100).toFixed(0)}%</b></div>
              <div>Jaw open <b>{metrics.jawOpen.toFixed(2)}</b></div>
            </dl>
          )}
          <h2 className="h2">Lip and forehead simulation</h2>
          {([["lipVolume", "Lip volume"], ["lipWidth", "Lip width"], ["foreheadFill", "Forehead fill"], ["browLift", "Brow lift"]] as const).map(([k, label]) => (
            <label key={k} className="block text-xs font-semibold">{label}
              <input type="range" min={-1} max={1} step={0.05} value={sim[k]} onChange={(e) => setSim({ ...sim, [k]: Number(e.target.value) })} className="mt-1 w-full" />
            </label>
          ))}
          <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Counselling notes" />
          <button type="button" className="btn-primary" onClick={() => void save()}>Save counselling record</button>
          {msg && <p className="text-emerald-800">{msg}</p>}
          {err && <p className="text-red-700">{err}</p>}
        </section>
      </div>
    </div>
  );
}
