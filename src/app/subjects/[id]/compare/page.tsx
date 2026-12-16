"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, imageUrl } from "@/lib/client/api";
import { colourChange, landmarkDisplacements, measurementDeltas, registerLandmarks, STABLE_POINTS } from "@/lib/compare/change";
import { VIEW_LABELS } from "@/lib/modules/registry";
import type { Landmark, MeasurementResult, ModuleId, ViewId } from "@/lib/types";

interface ImgRow { id: string; view: ViewId; captured_at: string; sessionId: string; timepoint: string; module: ModuleId }
interface ImgData { image: { id: string; width: number; height: number; view: ViewId; timepoint: string }; landmarkSets: { landmarks_json: string }[]; measurementSet: { results_json: string } | null }

export default function ComparePage() {
  const { id } = useParams<{ id: string }>();
  const [rows, setRows] = useState<ImgRow[]>([]);
  const [aId, setAId] = useState(""); const [bId, setBId] = useState("");
  const [loaded, setLoaded] = useState<Record<string, ImgData>>({});
  const A = aId ? loaded[aId] ?? null : null;
  const B = bId ? loaded[bId] ?? null : null;
  const [opacity, setOpacity] = useState(0.5);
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
  const deltas = A?.measurementSet && B?.measurementSet ? measurementDeltas(JSON.parse(A.measurementSet.results_json) as MeasurementResult[], JSON.parse(B.measurementSet.results_json) as MeasurementResult[]) : [];

  const t = reg?.transform;
  const matrix = t ? `matrix(${t.s * Math.cos(t.theta)} ${t.s * Math.sin(t.theta)} ${-t.s * Math.sin(t.theta)} ${t.s * Math.cos(t.theta)} ${t.tx} ${t.ty})` : undefined;

  return (
    <div className="space-y-4">
      <h1 className="h1">Serial comparison · <Link className="font-mono underline" href={`/subjects/${id}`}>{id}</Link></h1>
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
          <div className={`rounded-md p-3 text-sm ${reg?.acceptable ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
            {reg ? <>Registration on {reg.usedPoints.join(", ")}: residual {(reg.residualNorm * 100).toFixed(1)}% of intercanthal distance, scale {reg.scale.toFixed(3)}, rotation {reg.rotationDeg.toFixed(1)}°. {reg.acceptable ? "Alignment acceptable." : "Poor alignment – pose or expression differ; interpret changes with caution."}</>
              : "Not enough shared stable landmarks to register these images."}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <div className="mb-2 flex items-center gap-3 text-sm"><span className="font-semibold">Overlay (follow-up aligned to baseline)</span>
                <input type="range" min={0} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /><span>{Math.round(opacity * 100)}% follow-up</span></div>
              <svg viewBox={`0 0 ${A.image.width} ${A.image.height}`} className="w-full rounded bg-black">
                <image href={imageUrl(A.image.id)} width={A.image.width} height={A.image.height} />
                {matrix && <image href={imageUrl(B.image.id)} width={B.image.width} height={B.image.height} transform={matrix} opacity={opacity} />}
                {disp.filter((d) => d.magnitudeNorm > 0.01).map((d) => (
                  <g key={d.id}><line x1={d.from.x} y1={d.from.y} x2={d.to.x} y2={d.to.y} stroke="#facc15" strokeWidth={A.image.width / 400} />
                    <circle cx={d.to.x} cy={d.to.y} r={A.image.width / 300} fill="#facc15" /></g>))}
              </svg>
              <p className="mt-1 text-xs text-slate-500">Yellow vectors: landmark displacement after alignment (shown when &gt; 1% of intercanthal distance).</p>
            </div>
            <div className="card">
              <div className="mb-2 text-sm font-semibold">Colour-change map (Δa*, redness/bruising – descriptive)</div>
              {matrix ? <ColourMap a={A} b={B} matrixKey={JSON.stringify(reg!.transform)} landmarks={lmA} /> : <p className="text-sm text-slate-500">Needs registration.</p>}
              <p className="mt-1 text-xs text-slate-500">Red = redder than baseline, blue = less red. Whole-image exposure shift is removed, but lighting differences can still mimic change. Not a severity score.</p>
            </div>
          </div>
          <div className="card overflow-x-auto">
            <h2 className="h2 mb-2">Measurement change</h2>
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600"><tr><th className="px-2 py-1">Measurement</th><th>Unit</th><th>Baseline</th><th>Follow-up</th><th>Absolute change</th><th>% change</th></tr></thead>
              <tbody>{deltas.map((d) => (
                <tr key={d.id} className="border-t border-slate-100"><td className="px-2 py-1">{d.name}</td><td className="text-xs">{d.unit}</td>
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

function ColourMap({ a, b, matrixKey, landmarks }: { a: ImgData; b: ImgData; matrixKey: string; landmarks: Landmark[] }) {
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
      const { deltaA } = colourChange(da.data, db.data, n, mask);
      const out = new ImageData(W, H);
      for (let i = 0; i < n; i++) {
        const g = 0.299 * da.data[i * 4] + 0.587 * da.data[i * 4 + 1] + 0.114 * da.data[i * 4 + 2];
        let r = g, gg = g, bb = g;
        if (mask[i]) {
          const v = Math.max(-1, Math.min(1, deltaA[i] / 15));
          if (v > 0.15) { r = g + (255 - g) * v; gg = g * (1 - v); bb = g * (1 - v); }
          else if (v < -0.15) { bb = g + (255 - g) * -v; r = g * (1 + v); gg = g * (1 + v); }
        }
        out.data.set([r, gg, bb, 255], i * 4);
      }
      const c = ref.current!; c.width = W; c.height = H;
      c.getContext("2d")!.putImageData(out, 0, 0);
    })();
  }, [a, b, matrixKey, landmarks]);
  return <canvas ref={ref} className="w-full rounded" />;
}
