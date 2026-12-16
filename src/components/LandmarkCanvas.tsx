"use client";

import { useRef, useState } from "react";
import type { Landmark, Point } from "@/lib/types";

/** Point colour: clinician-placed/corrected = paper; auto = teal. Low confidence adds a gold ring (never hidden). */
const fill = (l: Landmark) => (l.source !== "auto" ? "#f4f7f8" : "#3dccc7");
export const isLowConf = (l: Landmark) => l.source === "auto" && l.confidence < 0.6;

/**
 * Image with an SVG landmark overlay in the image's own pixel coordinates.
 * Small precise dots; labels sit on paper chips at the end of a leader line,
 * pushed outward from the face so they never cover skin at the point itself.
 * Drag a point to correct it; in "place" mode a tap sets the active point.
 */
export default function LandmarkCanvas(props: {
  src: string; width: number; height: number; landmarks: Landmark[];
  editable?: boolean; placing?: string | null; onPlace?: (p: Point) => void;
  onMove?: (id: string, p: Point) => void; onMoveEnd?: () => void; selected?: string | null; onSelect?: (id: string) => void;
  extra?: React.ReactNode; showLabels?: boolean;
}) {
  const { src, width, height, landmarks, editable, placing, onPlace, onMove, onMoveEnd, selected, onSelect, extra, showLabels = true } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const r = Math.max(3, width / 360);
  const fs = Math.max(11, width / 85);

  const toImg = (e: React.PointerEvent): Point => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.max(0, Math.min(width, p.x)), y: Math.max(0, Math.min(height, p.y)) };
  };
  const end = () => { if (drag) onMoveEnd?.(); setDrag(null); };

  const cx = width / 2;
  return (
    <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Photograph with landmark overlay"
      className={`block h-auto w-full touch-none select-none bg-black ${placing ? "cursor-crosshair" : ""}`} style={{ borderRadius: "var(--r-stage)" }}
      onPointerDown={(e) => { if (placing && onPlace) onPlace(toImg(e)); }}
      onPointerMove={(e) => { if (drag && onMove) onMove(drag, toImg(e)); }}
      onPointerUp={end} onPointerLeave={end}>
      <image href={src} width={width} height={height} />
      {extra}
      {landmarks.map((l, i) => {
        const sel = selected === l.id, low = isLowConf(l);
        const dir = l.x < cx ? -1 : 1;
        const lx = l.x + dir * (r * 9 + (i % 3) * r * 4), ly = l.y - r * 4 - (i % 2) * r * 4;
        const text = `${l.abbreviation}${l.side !== "midline" ? ` ${l.side}` : ""}`;
        const tw = text.length * fs * 0.58 + fs * 0.8;
        return (
          <g key={l.id} className={editable ? "cursor-grab" : ""}
            onPointerDown={(e) => { if (!editable || placing) return; e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag(l.id); onSelect?.(l.id); }}>
            {/* generous invisible hit area (≥44 CSS px at typical zoom) */}
            <circle cx={l.x} cy={l.y} r={r * 6} fill="transparent" />
            {showLabels && (sel || low || landmarks.length <= 24) && (
              <g pointerEvents="none">
                <line x1={l.x} y1={l.y} x2={lx} y2={ly} stroke="rgba(244,247,248,0.7)" strokeWidth={r / 3} />
                <rect x={dir < 0 ? lx - tw : lx} y={ly - fs * 0.85} width={tw} height={fs * 1.3} rx={fs * 0.35} fill={low ? "#e4b15a" : "#f4f7f8"} />
                <text x={dir < 0 ? lx - tw / 2 : lx + tw / 2} y={ly + fs * 0.12} fontSize={fs} textAnchor="middle" fill="#102027" fontFamily="IBM Plex Sans, sans-serif" fontWeight={600}>{text}</text>
              </g>
            )}
            {sel && <circle cx={l.x} cy={l.y} r={r * 3.2} fill="none" stroke="#3dccc7" strokeWidth={r / 2.2} />}
            {low && <circle cx={l.x} cy={l.y} r={r * 2.4} fill="none" stroke="#e4b15a" strokeWidth={r / 2} />}
            <circle cx={l.x} cy={l.y} r={sel ? r * 1.4 : r} fill={fill(l)} stroke="#07131c" strokeWidth={r / 3} />
          </g>
        );
      })}
    </svg>
  );
}
