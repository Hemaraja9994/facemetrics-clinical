"use client";

import { useEffect, useId, useState } from "react";

/** Animated / draggable glowing teal scanner comparing baseline and simulated or post-op photos. */
export default function ScannerSweep({
  beforeSrc, afterSrc, width, height, labelA = "BEFORE", labelB = "AFTER",
}: {
  beforeSrc: string; afterSrc: string; width: number; height: number; labelA?: string; labelB?: string;
}) {
  const clipId = useId().replace(/:/g, "");
  const [pos, setPos] = useState(18);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    let raf = 0, dir = 1, p = pos;
    const tick = () => {
      p += dir * 0.45;
      if (p >= 96) { p = 96; dir = -1; }
      if (p <= 4) { p = 4; dir = 1; }
      setPos(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Restart only when play state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const x = (width * pos) / 100;
  return (
    <figure className="m-0">
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-none rounded-2xl bg-black" role="img" aria-label="Before and after scanner sweep"
          onPointerDown={(e) => { setPlaying(false); (e.currentTarget as SVGSVGElement).setPointerCapture?.(e.pointerId); }}
          onPointerMove={(e) => {
            if (e.buttons !== 1) return;
            const r = e.currentTarget.getBoundingClientRect();
            setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
          }}>
          <defs>
            <clipPath id={clipId}><rect x={0} y={0} width={x} height={height} /></clipPath>
            <linearGradient id={`${clipId}-glow`} x1="0" x2="1">
              <stop offset="0" stopColor="#2dd4bf" stopOpacity="0" />
              <stop offset="0.5" stopColor="#5eead4" stopOpacity="0.95" />
              <stop offset="1" stopColor="#2dd4bf" stopOpacity="0" />
            </linearGradient>
          </defs>
          <image href={afterSrc} width={width} height={height} />
          <g clipPath={`url(#${clipId})`}><image href={beforeSrc} width={width} height={height} /></g>
          <rect x={x - width / 40} y={0} width={width / 20} height={height} fill={`url(#${clipId}-glow)`} />
          <line x1={x} x2={x} y1={0} y2={height} stroke="#99f6e4" strokeWidth={width / 180} />
        </svg>
        <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-[#042f2e]/80 px-3 py-1 text-xs font-bold tracking-wide text-teal-100">BEFORE / AFTER</span>
        <span className="pointer-events-none absolute left-2 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">{labelA}</span>
        <span className="pointer-events-none absolute right-2 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">{labelB}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="btn-secondary !min-h-10 !px-3 !py-1.5 text-xs" onClick={() => setPlaying((v) => !v)}>{playing ? "Pause sweep" : "Play sweep"}</button>
        <label className="flex min-w-0 flex-1 items-center gap-2 text-xs">Scan
          <input type="range" min={0} max={100} value={pos} onChange={(e) => { setPlaying(false); setPos(Number(e.target.value)); }} className="w-full" />
        </label>
      </div>
    </figure>
  );
}
