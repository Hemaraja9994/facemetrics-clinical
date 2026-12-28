"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHero } from "@/components/ui";
import ScannerSweep from "@/components/compare/ScannerSweep";
import { api } from "@/lib/client/api";
import { getImageLandmarker } from "@/lib/client/mediapipe";
import { SIMULATION_WATERMARK } from "@/lib/legal";
import { approxMeasures, SIM_PRESETS, warpImageData, warpMesh, ZERO_SLIDERS, type MeshPoint, type WarpSliders } from "@/lib/simulator";

const SLIDERS: { key: keyof WarpSliders; label: string }[] = [
  { key: "noseBridge", label: "Nose bridge" },
  { key: "noseTip", label: "Nose tip" },
  { key: "alarWidth", label: "Alar width" },
  { key: "chinProjection", label: "Chin projection" },
  { key: "chinHeight", label: "Chin height" },
  { key: "upperLip", label: "Upper lip" },
  { key: "lowerLip", label: "Lower lip" },
  { key: "brow", label: "Brow" },
  { key: "forehead", label: "Forehead" },
  { key: "jawline", label: "Jawline" },
];

export default function SimulatorPage() {
  return <Suspense fallback={<p className="text-muted">Loading simulator…</p>}><SimulatorInner /></Suspense>;
}

function SimulatorInner() {
  const search = useSearchParams();
  const sessionId = search.get("session") ?? "";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [mesh, setMesh] = useState<MeshPoint[] | null>(null);
  const [sliders, setSliders] = useState<WarpSliders>({ ...ZERO_SLIDERS });
  const [split, setSplit] = useState(50);
  const [notes, setNotes] = useState("");
  const [include, setInclude] = useState(true);
  const [follow, setFollow] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [showSweep, setShowSweep] = useState(true);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const warped = useMemo(() => (mesh ? warpMesh(mesh, sliders) : null), [mesh, sliders]);
  const beforeM = mesh ? approxMeasures(mesh) : null;
  const afterM = warped ? approxMeasures(warped) : null;

  const draw = useCallback(() => {
    const c = canvasRef.current, img = imgRef.current;
    if (!c || !img || !mesh || !warped) return;
    const W = img.naturalWidth, H = img.naturalHeight;
    c.width = W; c.height = H;
    const ctx = c.getContext("2d")!;
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = W; srcCanvas.height = H;
    srcCanvas.getContext("2d")!.drawImage(img, 0, 0);
    const srcData = srcCanvas.getContext("2d")!.getImageData(0, 0, W, H);
    const out = warpImageData(srcData, mesh, warped);
    const cut = Math.round((split / 100) * W);
    ctx.putImageData(srcData, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(cut, 0, W - cut, H); ctx.clip();
    ctx.putImageData(out, 0, 0);
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(12, H - 36, Math.min(W - 24, 620), 24);
    ctx.fillStyle = "#3b1d9e";
    ctx.font = "16px sans-serif";
    ctx.fillText(SIMULATION_WATERMARK, 18, H - 18);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cut, 0); ctx.lineTo(cut, H); ctx.stroke();
    setBeforeUrl(srcCanvas.toDataURL("image/jpeg", 0.86));
    const afterCanvas = document.createElement("canvas");
    afterCanvas.width = W; afterCanvas.height = H;
    afterCanvas.getContext("2d")!.putImageData(out, 0, 0);
    setAfterUrl(afterCanvas.toDataURL("image/jpeg", 0.86));
  }, [mesh, warped, split]);

  useEffect(() => { draw(); }, [draw]);

  async function loadFromUrl(url: string) {
    setErr(""); setMsg("");
    const img = new Image();
    img.src = url;
    await img.decode();
    imgRef.current = img;
    setSrc(url);
    const lm = await getImageLandmarker();
    const face = lm.detect(img).faceLandmarks?.[0];
    if (!face) { setErr("No face mesh was found in this photo. Try a frontal photo, or open 3D Studio / Surgical Scanner demo modes."); setMesh(null); return; }
    setMesh(face.map((p) => ({ x: p.x * img.naturalWidth, y: p.y * img.naturalHeight })));
  }

  async function onFile(file: File) {
    await loadFromUrl(URL.createObjectURL(file));
  }

  async function save() {
    if (!sessionId) { setErr("Open the simulator from a session so the record can be saved."); return; }
    const c = canvasRef.current;
    if (!c) return;
    setErr("");
    try {
      const preview = c.toDataURL("image/jpeg", 0.82);
      await api("/api/counselling", { method: "POST", json: { session_id: sessionId, kind: "simulator", title: "Plastic surgery simulator", notes, data: { sliders, measures: { before: beforeM, after: afterM } }, preview_png: preview, include_in_report: include, follow_up_on: follow || undefined } });
      setMsg("Counselling record saved. It is labelled as a simulation, not a prediction.");
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <PageHero title="Plastic surgery simulator" subtitle="Landmark-guided 2D warp for visual counselling. Simulation — visual counselling aid, not a surgical prediction."
        actions={<>
          <Link className="btn-on-dark" href="/studio-3d">3D studio</Link>
          <Link className="btn-ghost-dark" href="/scanner">Surgical scanner</Link>
        </>} />
      <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{SIMULATION_WATERMARK}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="card space-y-3">
          <div className="flex flex-wrap gap-2">
            <label className="btn-secondary inline-flex cursor-pointer">
              Upload or choose a photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
            </label>
            <button type="button" className="btn-secondary" onClick={() => { window.location.href = "/scanner"; }}>Open demo scanner</button>
            <Link className="btn-secondary" href="/studio-3d">Open demo 3D model</Link>
          </div>
          {src && <canvas ref={canvasRef} className="w-full rounded-2xl bg-black" />}
          {src && (
            <label className="block text-xs">Before / after split
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="mt-1 w-full" />
            </label>
          )}
          {src && beforeUrl && afterUrl && (
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={showSweep} onChange={(e) => setShowSweep(e.target.checked)} /> Before / after scanner sweep</label>
              {showSweep && imgRef.current && <ScannerSweep beforeSrc={beforeUrl} afterSrc={afterUrl} width={imgRef.current.naturalWidth} height={imgRef.current.naturalHeight} />}
            </div>
          )}
        </section>
        <aside className="card space-y-3">
          {SLIDERS.map((s) => (
            <label key={s.key} className="block text-xs font-semibold text-ink">{s.label}
              <input type="range" min={-0.08} max={0.08} step={0.002} value={sliders[s.key]} onChange={(e) => setSliders({ ...sliders, [s.key]: Number(e.target.value) })} className="mt-1 w-full" />
            </label>
          ))}
          <div className="flex flex-wrap gap-1">
            {SIM_PRESETS.map((p) => (
              <button key={p.id} type="button" className="btn-secondary !px-3 !py-1 text-xs" onClick={() => setSliders({ ...ZERO_SLIDERS, ...p.sliders })}>{p.label}</button>
            ))}
          </div>
          {beforeM && afterM && (
            <dl className="space-y-1 text-xs">
              <div>Nasal length: {beforeM.nasalLengthPx.toFixed(0)} → {afterM.nasalLengthPx.toFixed(0)} px</div>
              <div>Alar width: {beforeM.alarWidthPx.toFixed(0)} → {afterM.alarWidthPx.toFixed(0)} px</div>
              <div>Mouth width: {beforeM.mouthWidthPx.toFixed(0)} → {afterM.mouthWidthPx.toFixed(0)} px</div>
              <div>Lower face: {beforeM.lowerFacePx.toFixed(0)} → {afterM.lowerFacePx.toFixed(0)} px</div>
              <p className="text-muted">Pixel measures are approximate and for counselling only.</p>
            </dl>
          )}
          <textarea className="input" rows={3} placeholder="Counselling notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <label className="block text-xs">Follow-up date<input className="input mt-1" type="date" value={follow} onChange={(e) => setFollow(e.target.value)} /></label>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} /> Include in the signed report</label>
          <button type="button" className="btn-primary w-full" onClick={() => void save()}>Save counselling record</button>
          {msg && <p className="text-sm text-emerald-800">{msg}</p>}
          {err && <p className="text-sm text-red-700">{err}</p>}
        </aside>
      </div>
    </div>
  );
}
