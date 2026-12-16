"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, imageUrl } from "@/lib/client/api";
import { colourChange, landmarkDisplacements, measurementDeltas, registerLandmarks, STABLE_POINTS } from "@/lib/compare/change";
import { VIEW_LABELS } from "@/lib/modules/registry";
import { REGION_LABELS, regionChanges, regionPolygons, type RegionChange } from "@/lib/compare/regions";
import type { Point } from "@/lib/types";
import type { Landmark, MeasurementResult, ModuleId, ViewId } from "@/lib/types";

interface ImgRow { id: string; view: ViewId; captured_at: string; sessionId: string; timepoint: string; module: ModuleId }
interface ImgData { image: { id: string; width: number; height: number; view: ViewId; timepoint: string }; landmarkSets: { landmarks_json: string; mesh_json: string | null }[]; measurementSet: { results_json: string } | null }

export default function ComparePage() {
  const { id } = useParams<{ id: string }>();
  const [rows, setRows] = useState<ImgRow[]>([]);
  const [aId, setAId] = useState(""); const [bId, setBId] = useState("");
  const [loaded, setLoaded] = useState<Record<string, ImgData>>({});
  const A = aId ? loaded[aId] ?? null : null;
  const B = bId ? loaded[bId] ?? null : null;
  const [split, setSplit] = useState(0.5);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const s = await api<{ sessions: { id: string; timepoint: string; module: ModuleId }[] }>(`/api/subjects/${id}`);
      const all: ImgRow[] = [];
      for (const ses of s.sessions) {
        const d = await api<{ images: { id: string; view: ViewId; captured_at: string }[] }>(`/api/sessions/${ses.id}`);
        for (const im of d.images) all.push({ ...im, sessionId: ses.id, timepoint: ses.timepoint, module: ses.module });
      }
      setRows(all);
    })().catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => {
    for (const x of [aId, bId]) if (x && !loaded[x]) api<ImgData>(`/api/images/${x}`).then((d) => setLoaded((p) => ({ ...p, [x]: d })));
  }, [aId, bId, loaded]);

  const aRow = rows.find((r) => r.id === aId);
  const options = (exclude?: string, view?: ViewId) => rows.filter((r) => r.id !== exclude && (!view || r.view === view));
  const lmA = useMemo<Landmark[]>(() => (A?.landmarkSets[0] ? JSON.parse(A.landmarkSets[0].landmarks_json) : []), [A]);
  const lmB = useMemo<Landmark[]>(() => (B?.landmarkSets[0] ? JSON.parse(B.landmarkSets[0].landmarks_json) : []), [B]);
  const stable = (aRow && STABLE_POINTS[aRow.module]) || STABLE_POINTS.default;
  const reg = lmA.length && lmB.length ? registerLandmarks(lmA, lmB, stable) : null;
  const disp = reg ? landmarkDisplacements(lmA, lmB, reg) : [];
  const meshA = A?.landmarkSets[0]?.mesh_json ?? null, meshB = B?.landmarkSets[0]?.mesh_json ?? null;
  const polyKey = reg && meshA && meshB ? JSON.stringify([regionPolygons(JSON.parse(meshA)), regionPolygons(JSON.parse(meshB), reg.transform)]) : "";
  const [regions, setRegions] = useState<RegionChange[]>([]);
  const deltas = A?.measurementSet && B?.measurementSet ? measurementDeltas(JSON.parse(A.measurementSet.results_json) as MeasurementResult[], JSON.parse(B.measurementSet.results_json) as MeasurementResult[]) : [];

  const t = reg?.transform;
  const matrix = t ? `matrix(${t.s * Math.cos(t.theta)} ${t.s * Math.sin(t.theta)} ${-t.s * Math.sin(t.theta)} ${t.s * Math.cos(t.theta)} ${t.tx} ${t.ty})` : undefined;

  return (
    <div className="space-y-4">
      <h1 className="h1">Compare timepoints · <Link className="font-mono underline" href={`/subjects/${id}`}>{id}</Link></h1>
      {err && <p className="text-red-700">{err}</p>}
      <div className="card grid gap-3 sm:grid-cols-2">
        <div><label className="label">Baseline</label>
          <select className="input" value={aId} onChange={(e) => { setAId(e.target.value); setBId(""); }}><option value="">—</option>
            {options().map((r) => <option key={r.id} value={r.id}>{r.timepoint} · {VIEW_LABELS[r.view]} · {r.captured_at.slice(0, 10)}</option>)}</select></div>
        <div><label className="label">Follow-up (same view)</label>
          <select className="input" value={bId} onChange={(e) => setBId(e.target.value)} disabled={!aRow}><option value="">—</option>
            {options(aId, aRow?.view).map((r) => <option key={r.id} value={r.id}>{r.timepoint} · {r.captured_at.slice(0, 10)}</option>)}</select></div>
      </div>

      {A && B && (
        <>
          <div className={`glass p-3 text-sm ${reg?.acceptable ? "" : "border-[var(--gold)]"}`}><span className={`chip mr-2 ${reg?.acceptable ? "chip-ok" : "chip-gold"}`}>{reg?.acceptable ? "aligned" : "check alignment"}</span>
            {reg ? <>Registration on {reg.usedPoints.join(", ")}: residual {(reg.residualNorm * 100).toFixed(1)}% of intercanthal distance, scale {reg.scale.toFixed(3)}, rotation {reg.rotationDeg.toFixed(1)}°. {reg.acceptable ? "Alignment acceptable." : "Poor alignment – pose or expression differ; interpret changes with caution."}</>
              : "Not enough shared stable landmarks to register these images."}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <div className="mb-2 flex items-center justify-between text-sm"><span className="font-semibold text-[var(--paper)]">Registered before / after</span>
                <span className="num text-xs text-[var(--text-muted)]">{aRow?.timepoint} ◀ ▶ {rows.find((r) => r.id === bId)?.timepoint}</span></div>
              <svg viewBox={`0 0 ${A.image.width} ${A.image.height}`} className="w-full bg-black" style={{ borderRadius: "var(--r-stage)" }} role="img" aria-label="Baseline and aligned follow-up with a wipe divider">
                <defs><clipPath id="wipe"><rect x={A.image.width * split} y={0} width={A.image.width * (1 - split)} height={A.image.height} /></clipPath></defs>
                <image href={imageUrl(A.image.id)} width={A.image.width} height={A.image.height} />
                {matrix && <g clipPath="url(#wipe)"><image href={imageUrl(B.image.id)} width={B.image.width} height={B.image.height} transform={matrix} /></g>}
                <line x1={A.image.width * split} y1={0} x2={A.image.width * split} y2={A.image.height} stroke="#f4f7f8" strokeWidth={A.image.width / 300} />
                {disp.filter((d) => d.magnitudeNorm > 0.01).map((d) => (
                  <g key={d.id}><line x1={d.from.x} y1={d.from.y} x2={d.to.x} y2={d.to.y} stroke="#3dccc7" strokeWidth={A.image.width / 400} />
                    <circle cx={d.to.x} cy={d.to.y} r={A.image.width / 320} fill="#3dccc7" /></g>))}
              </svg>
              <label className="mt-2 flex items-center gap-3 text-xs text-[var(--text-muted)]"><span>Baseline</span>
                <input className="scrubber flex-1" type="range" min={0} max={1} step={0.01} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Before/after divider" />
                <span>Follow-up</span></label>
              <p className="mt-1 text-xs text-[var(--text-faint)]">Teal vectors: landmark displacement after alignment (shown when &gt; 1% of intercanthal distance).</p>
            </div>
            <div className="card">
              <div className="mb-2 text-sm font-semibold">Colour-change map (Δa*, redness/bruising – descriptive)</div>
              {matrix ? <ColourMap a={A} b={B} matrixKey={JSON.stringify(reg!.transform)} landmarks={lmA} polyKey={polyKey} onRegions={setRegions} /> : <p className="text-sm text-slate-500">Needs registration.</p>}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]" aria-label="Legend"><span className="flex items-center gap-1"><i className="inline-block h-3 w-6 rounded" style={{ background: "#c98a93" }} /> redder (edema/ecchymosis candidate)</span><span className="flex items-center gap-1"><i className="inline-block h-3 w-6 rounded" style={{ background: "#3dccc7" }} /> less red</span><span className="flex items-center gap-1"><i className="inline-block h-3 w-6 rounded bg-[#808080]" /> no change</span></div>
              <p className="mt-1 text-xs text-slate-500"> The median whole-face colour shift (exposure/white balance) is removed, but lighting differences can still mimic change. Not a severity score.</p>
            </div>
          </div>
          {polyKey && (
            <div className="card overflow-x-auto">
              <h2 className="h2 mb-1">Regional change (post-operative tracking)</h2>
              <p className="mb-2 text-xs text-slate-500">Objective, descriptive observations – not severity grades or diagnoses. Colour: mean Δa* (+ = redder, e.g. erythema/ecchymosis) and ΔL* (– = darker); “changed” = share of pixels with |Δa*| ≥ 5. Area: change in the projected mesh-contour area after alignment (the mesh is model-fitted and can under-represent swelling).</p>
              <table className="paper w-full overflow-hidden text-sm">
                <thead className="bg-[#e3eaed] text-left text-xs uppercase text-[#3a4f58]"><tr><th className="px-2 py-1">Region</th><th>Mean Δa*</th><th>Mean ΔL*</th><th>Changed</th><th>Area change</th></tr></thead>
                <tbody>{regions.map((r) => (
                  <tr key={r.region} className="border-t border-[#d5dee2]"><td className="px-2 py-1">{REGION_LABELS[r.region] ?? r.region}</td>
                    <td className={`font-mono ${r.meanDeltaA !== null && r.meanDeltaA >= 3 ? "font-semibold text-[#8a2f38]" : ""}`}>{r.meanDeltaA !== null ? r.meanDeltaA.toFixed(1) : "—"}</td>
                    <td className="font-mono">{r.meanDeltaL !== null ? r.meanDeltaL.toFixed(1) : "—"}</td>
                    <td className="font-mono">{r.changedFrac !== null ? `${Math.round(r.changedFrac * 100)}%` : "—"}</td>
                    <td className="font-mono">{r.areaChangePct !== null ? `${r.areaChangePct > 0 ? "+" : ""}${r.areaChangePct.toFixed(1)}%` : "—"}</td></tr>))}
                </tbody>
              </table>
            </div>
          )}
          <div className="card overflow-x-auto">
            <h2 className="h2 mb-2">Measurement change</h2>
            <table className="paper w-full overflow-hidden text-sm">
              <thead className="bg-[#e3eaed] text-left text-xs uppercase text-[#3a4f58]"><tr><th className="px-2 py-1">Measurement</th><th>Unit</th><th>Baseline</th><th>Follow-up</th><th>Absolute change</th><th>% change</th></tr></thead>
              <tbody>{deltas.map((d) => (
                <tr key={d.id} className="border-t border-[#d5dee2]"><td className="px-2 py-1">{d.name}</td><td className="text-xs">{d.unit}</td>
                  <td className="font-mono">{d.baseline?.toFixed(3) ?? "—"}</td><td className="font-mono">{d.followUp?.toFixed(3) ?? "—"}</td>
                  <td className="font-mono">{d.absChange !== null ? (d.absChange > 0 ? "+" : "") + d.absChange.toFixed(3) : "—"}</td>
                  <td className="font-mono">{d.pctChange !== null ? `${d.pctChange > 0 ? "+" : ""}${d.pctChange.toFixed(1)}%` : "n/a"}</td></tr>))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function ColourMap({ a, b, matrixKey, landmarks, polyKey, onRegions }: { a: ImgData; b: ImgData; matrixKey: string; landmarks: Landmark[]; polyKey: string; onRegions: (r: RegionChange[]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const matrix = JSON.parse(matrixKey) as { s: number; theta: number; tx: number; ty: number };
    (async () => {
      const [ia, ib] = [new Image(), new Image()];
      ia.src = imageUrl(a.image.id); ib.src = imageUrl(b.image.id);
      await Promise.all([ia.decode(), ib.decode()]);
      const k = Math.min(1, 640 / a.image.width);
      const W = Math.round(a.image.width * k), H = Math.round(a.image.height * k);
      const draw = (img: HTMLImageElement, m?: typeof matrix) => {
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.scale(k, k);
        if (m) ctx.transform(m.s * Math.cos(m.theta), m.s * Math.sin(m.theta), -m.s * Math.sin(m.theta), m.s * Math.cos(m.theta), m.tx, m.ty);
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, W, H);
      };
      const da = draw(ia), db = draw(ib, matrix);
      // mask: landmark bounding box, expanded
      const xs = landmarks.map((l) => l.x * k), ys = landmarks.map((l) => l.y * k);
      const pad = 0.15 * (Math.max(...xs) - Math.min(...xs));
      const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
      const n = W * H, mask = new Uint8Array(n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && db.data[(y * W + x) * 4 + 3] > 0) mask[y * W + x] = 1;
      const { deltaA, globalShift } = colourChange(da.data, db.data, n, mask);
      const out = new ImageData(W, H);
      for (let i = 0; i < n; i++) {
        const g = 0.299 * da.data[i * 4] + 0.587 * da.data[i * 4 + 1] + 0.114 * da.data[i * 4 + 2];
        let r = g, gg = g, bb = g;
        if (mask[i]) {
          const v = Math.max(-1, Math.min(1, deltaA[i] / 15));
          // restrained palette: muted rose = redder, teal = less red
          if (v > 0.15) { r = g + (201 - g) * v; gg = g + (138 - g) * v; bb = g + (147 - g) * v; }
          else if (v < -0.15) { r = g + (61 - g) * -v; gg = g + (204 - g) * -v; bb = g + (199 - g) * -v; }
        }
        out.data.set([r, gg, bb, 255], i * 4);
      }
      const c = ref.current!; c.width = W; c.height = H;
      const ctx2 = c.getContext("2d")!;
      ctx2.putImageData(out, 0, 0);
      if (polyKey) {
        const [pa, pb] = JSON.parse(polyKey) as [Record<string, Point[]>, Record<string, Point[]>];
        ctx2.strokeStyle = "rgba(228,177,90,0.7)"; ctx2.lineWidth = 1;
        for (const poly of Object.values(pa)) { ctx2.beginPath(); poly.forEach((q, i) => (i ? ctx2.lineTo(q.x * k, q.y * k) : ctx2.moveTo(q.x * k, q.y * k))); ctx2.closePath(); ctx2.stroke(); }
        onRegions(regionChanges(pa, pb, { a: da.data, b: db.data, width: W, height: H, k, shift: globalShift }));
      }
    })();
  }, [a, b, matrixKey, landmarks, polyKey, onRegions]);
  return <canvas ref={ref} className="w-full" style={{ borderRadius: "var(--r-stage)" }} />;
}
