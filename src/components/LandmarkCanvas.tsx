"use client";

import { useRef, useState } from "react";
import type { Landmark, Point } from "@/lib/types";

const colour = (l: Landmark) => (l.source !== "auto" ? "#2563eb" : l.confidence < 0.6 ? "#dc2626" : l.confidence < 0.8 ? "#d97706" : "#16a34a");

/**
 * Image with an SVG landmark overlay. The SVG uses the image's pixel
 * coordinate system, so stored coordinates are drawn exactly as saved.
 * Drag a point to correct it; in "place" mode a click sets the active point.
 */
export default function LandmarkCanvas(props: {
  src: string; width: number; height: number; landmarks: Landmark[];
  editable?: boolean; placing?: string | null; onPlace?: (p: Point) => void;
  onMove?: (id: string, p: Point) => void; selected?: string | null; onSelect?: (id: string) => void;
  extra?: React.ReactNode; showLabels?: boolean;
}) {
  const { src, width, height, landmarks, editable, placing, onPlace, onMove, selected, onSelect, extra, showLabels = true } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const r = Math.max(4, width / 220);

  const toImg = (e: React.PointerEvent): Point => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM()!.inverse();
    const p = pt.matrixTransform(m);
    return { x: Math.max(0, Math.min(width, p.x)), y: Math.max(0, Math.min(height, p.y)) };
  };

  return (
    <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className={`block h-auto w-full touch-none select-none rounded-[20px] bg-black shadow-[0_12px_32px_rgba(76,60,196,0.12)] ${placing ? "cursor-crosshair" : ""}`}
      onPointerDown={(e) => { if (placing && onPlace) onPlace(toImg(e)); }}
      onPointerMove={(e) => { if (drag && onMove) onMove(drag, toImg(e)); }}
      onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
      <image href={src} width={width} height={height} />
      {extra}
      {landmarks.map((l) => (
        <g key={l.id} onPointerDown={(e) => { if (!editable || placing) return; e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag(l.id); onSelect?.(l.id); }}
          className={editable ? "cursor-grab" : ""}>
          <circle cx={l.x} cy={l.y} r={selected === l.id ? r * 1.8 : r} fill={colour(l)} stroke="white" strokeWidth={r / 3} opacity={0.95} />
          {l.confidence < 0.6 && l.source === "auto" && <circle cx={l.x} cy={l.y} r={r * 2.6} fill="none" stroke="#dc2626" strokeWidth={r / 3} strokeDasharray={`${r} ${r / 1.5}`} />}
          {showLabels && <text x={l.x + r * 1.6} y={l.y - r * 1.2} fontSize={r * 2.6} fill="white" stroke="black" strokeWidth={r / 4} paintOrder="stroke">{l.abbreviation}{l.side !== "midline" ? ` ${l.side}` : ""}</text>}
        </g>
      ))}
    </svg>
  );
}
