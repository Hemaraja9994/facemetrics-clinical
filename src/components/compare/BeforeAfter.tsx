"use client";

import { useId, useState } from "react";
import { imageUrl } from "@/lib/client/api";
import type { Displacement, Registration } from "@/lib/compare/change";
import ScannerSweep from "@/components/compare/ScannerSweep";

export interface BAImage { id: string; width: number; height: number }
export type BAMode = "side" | "slider" | "blend" | "scan";

/** SVG transform that draws the follow-up photo in the baseline photo's frame. */
export function alignMatrix(reg: Registration | null): string | undefined {
  const t = reg?.transform;
  return t ? `matrix(${t.s * Math.cos(t.theta)} ${t.s * Math.sin(t.theta)} ${-t.s * Math.sin(t.theta)} ${t.s * Math.cos(t.theta)} ${t.tx} ${t.ty})` : undefined;
}

function Guides({ w, h, on }: { w: number; h: number; on: boolean }) {
  if (!on) return null;
  const sw = w / 700;
  return (
    <g stroke="#ffffff" strokeOpacity={0.55} strokeWidth={sw} strokeDasharray={`${sw * 6} ${sw * 6}`} pointerEvents="none">
      {[1, 2, 3].map((i) => <line key={`h${i}`} x1={0} x2={w} y1={(h * i) / 4} y2={(h * i) / 4} />)}
      <line x1={w / 2} x2={w / 2} y1={0} y2={h} />
    </g>
  );
}

function Tag({ text, right = false }: { text: string; right?: boolean }) {
  return <span className={`pointer-events-none absolute top-2 rounded-full bg-[#1b1530]/70 px-2.5 py-0.5 text-xs font-bold text-white ${right ? "right-2" : "left-2"}`}>{text}</span>;
}

function Vectors({ disp, w }: { disp: Displacement[]; w: number }) {
  return (
    <g pointerEvents="none">
      {disp.filter((d) => d.magnitudeNorm > 0.01).map((d) => (
        <g key={d.id}>
          <line x1={d.from.x} y1={d.from.y} x2={d.to.x} y2={d.to.y} stroke="#f97316" strokeWidth={w / 350} />
          <circle cx={d.to.x} cy={d.to.y} r={w / 260} fill="#f97316" stroke="#fff" strokeWidth={w / 900} />
        </g>
      ))}
    </g>
  );
}

/**
 * Before/after view of two photographs of the same view, with the follow-up aligned to the baseline
 * on stable landmarks. Side by side, a wipe slider, or a blend.
 */
export default function BeforeAfter({ a, b, reg, disp = [], labelA, labelB, mode, compact = false }: {
  a: BAImage; b: BAImage; reg: Registration | null; disp?: Displacement[]; labelA: string; labelB: string; mode: BAMode; compact?: boolean;
}) {
  const clipId = useId().replace(/:/g, "");
  const [wipe, setWipe] = useState(50);
  const [blend, setBlend] = useState(50);
  const [guides, setGuides] = useState(true);
  const [vectors, setVectors] = useState(false);
  const m = alignMatrix(reg);
  const W = a.width, H = a.height;
  const follow = m ? <image href={imageUrl(b.id)} width={b.width} height={b.height} transform={m} /> : null;

  return (
    <div className="space-y-2">
      {mode === "side" && (
        <div className="grid grid-cols-2 gap-2">
          <figure className="m-0">
            <div className="relative">
              <svg viewBox={`0 0 ${W} ${H}`} className="block w-full rounded-2xl bg-black" role="img" aria-label={`Before: ${labelA}`}>
                <image href={imageUrl(a.id)} width={W} height={H} />
                <Guides w={W} h={H} on={guides} />
              </svg>
              <Tag text="Before" />
            </div>
            <figcaption className="mt-1 text-center text-xs text-muted">{labelA}</figcaption>
          </figure>
          <figure className="m-0">
            <div className="relative">
              <svg viewBox={`0 0 ${W} ${H}`} className="block w-full rounded-2xl bg-black" role="img" aria-label={`After, aligned to before: ${labelB}`}>
                {follow ?? <image href={imageUrl(b.id)} width={b.width} height={b.height} />}
                <Guides w={W} h={H} on={guides} />{vectors && <Vectors disp={disp} w={W} />}
              </svg>
              <Tag text="After" />
            </div>
            <figcaption className="mt-1 text-center text-xs text-muted">{labelB}{m ? " · aligned" : " · not aligned"}</figcaption>
          </figure>
        </div>
      )}
      {mode === "slider" && (
        <figure className="m-0 mx-auto max-w-2xl">
          <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-none rounded-2xl bg-black" role="img" aria-label={`Wipe comparison, ${wipe}% after`}
            onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); }}
            onPointerMove={(e) => { if (e.buttons !== 1) return; const r = e.currentTarget.getBoundingClientRect(); setWipe(Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)))); }}>
            <defs><clipPath id={clipId}><rect x={0} y={0} width={(W * wipe) / 100} height={H} /></clipPath></defs>
            <image href={imageUrl(a.id)} width={W} height={H} />
            {follow && <g clipPath={`url(#${clipId})`}>{follow}</g>}
            <Guides w={W} h={H} on={guides} />{vectors && <Vectors disp={disp} w={W} />}
            <line x1={(W * wipe) / 100} x2={(W * wipe) / 100} y1={0} y2={H} stroke="#fff" strokeWidth={W / 250} />
            <circle cx={(W * wipe) / 100} cy={H / 2} r={W / 45} fill="#5b30d9" stroke="#fff" strokeWidth={W / 300} />
          </svg>
          <Tag text="After" /><Tag text="Before" right />
          </div>
          <label className="mt-2 flex items-center gap-3 text-sm"><span className="w-16 shrink-0 font-semibold text-ink">Before</span>
            <input type="range" className="w-full accent-[#5b30d9]" min={0} max={100} value={wipe} onChange={(e) => setWipe(Number(e.target.value))} aria-label="Wipe position: share of the after photo shown" />
            <span className="w-16 shrink-0 text-right font-semibold text-ink">After</span></label>
          <figcaption className="text-xs text-muted">Drag across the photo or use the slider. Left of the line: {labelB}. Right: {labelA}.</figcaption>
        </figure>
      )}
      {mode === "scan" && (
        <ScannerSweep beforeSrc={imageUrl(a.id)} afterSrc={imageUrl(b.id)} width={W} height={H} labelA={labelA} labelB={labelB} />
      )}
      {mode === "blend" && (
        <figure className="m-0 mx-auto max-w-2xl">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-2xl bg-black" role="img" aria-label={`Blend, ${blend}% after`}>
            <image href={imageUrl(a.id)} width={W} height={H} />
            {follow && <g opacity={blend / 100}>{follow}</g>}
            <Guides w={W} h={H} on={guides} />{vectors && <Vectors disp={disp} w={W} />}
          </svg>
          <label className="mt-2 flex items-center gap-3 text-sm"><span className="w-16 shrink-0 font-semibold text-ink">Before</span>
            <input type="range" className="w-full accent-[#5b30d9]" min={0} max={100} value={blend} onChange={(e) => setBlend(Number(e.target.value))} aria-label="Blend: share of the after photo" />
            <span className="w-16 shrink-0 text-right font-semibold text-ink">After</span></label>
        </figure>
      )}
      {!compact && (
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Reference lines</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={vectors} onChange={(e) => setVectors(e.target.checked)} />Landmark movement arrows</label>
        </div>
      )}
    </div>
  );
}
