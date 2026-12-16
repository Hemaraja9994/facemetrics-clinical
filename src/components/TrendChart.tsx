"use client";

import { useEffect, useRef, useState } from "react";

export interface TrendPoint { label: string; detail?: string; value: number }

/**
 * One series over time: a 2px line with 8px markers, a recessive grid and a tooltip on hover or focus.
 * Drawn at the container's real width so text keeps its size on phones.
 */
export default function TrendChart({ title, unit, points, min, max, height = 200, format = (v) => String(Math.round(v * 100) / 100) }: {
  title: string; unit?: string; points: TrendPoint[]; min?: number; max?: number; height?: number; format?: (v: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(560);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!points.length) return <p className="text-sm text-muted">No values yet.</p>;
  const vals = points.map((p) => p.value);
  let lo = min ?? Math.min(...vals);
  let hi = max ?? Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  if (min === undefined || max === undefined) { const pad = (hi - lo) * 0.12; if (min === undefined) lo -= pad; if (max === undefined) hi += pad; }
  const L = 44, R = 16, T = 14, B = 34;
  const iw = w - L - R, ih = height - T - B;
  const x = (i: number) => L + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => T + ih - ((v - lo) / (hi - lo)) * ih;
  const ticks = niceTicks(lo, hi);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(iw / 70))));
  const h = hover !== null ? points[hover] : null;

  return (
    <figure className="trend-chart" ref={box}>
      <figcaption className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-xs text-muted">latest <b className="text-ink">{format(points[points.length - 1].value)}{unit ? ` ${unit}` : ""}</b></span>
      </figcaption>
      <div className="relative">
        <svg width={w} height={height} role="img" aria-label={`${title}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(", ")}`} onMouseLeave={() => setHover(null)}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="#ebe7f4" strokeWidth={1} />
              <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#5a5470">{format(t)}</text>
            </g>
          ))}
          {points.map((p, i) => (i % every === 0 || i === points.length - 1) && (
            <text key={`l${i}`} x={x(i)} y={height - 12} textAnchor="middle" fontSize={11} fill="#5a5470">{p.label}</text>
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} stroke="#c9bff2" strokeWidth={1} />}
          <path d={path} fill="none" stroke="#5b30d9" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4} fill={i === points.length - 1 ? "#f97316" : "#5b30d9"} stroke="#fff" strokeWidth={2} />
              <rect x={x(i) - Math.max(12, iw / points.length / 2)} y={T} width={Math.max(24, iw / points.length)} height={ih} fill="transparent"
                tabIndex={0} aria-label={`${p.label}${p.detail ? `, ${p.detail}` : ""}: ${format(p.value)}${unit ? ` ${unit}` : ""}`}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
            </g>
          ))}
        </svg>
        {h && hover !== null && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(x(hover), 70), w - 70), top: Math.max(0, y(h.value) - 52) }} role="status">
            <b>{format(h.value)}{unit ? ` ${unit}` : ""}</b>
            <span>{h.label}{h.detail ? ` · ${h.detail}` : ""}</span>
          </div>
        )}
      </div>
    </figure>
  );
}

/** Round-number gridlines (1, 2 or 5 times a power of ten) inside lo..hi, about four of them. */
function niceTicks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step - 1e-9) * step; t <= hi + 1e-9; t += step) out.push(Number(t.toFixed(10)));
  return out;
}
