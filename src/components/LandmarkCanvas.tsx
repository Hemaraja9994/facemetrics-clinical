"use client";

import { useEffect, useRef, useState } from "react";
import type { Landmark, MeasurementResult, Point } from "@/lib/types";
import { resolvePhotoSrc } from "@/lib/client/localPhotos";

/** Point colours follow the measurement guide's review states. */
export const POINT_COLOURS = { good: "#16a34a", check: "#d97706", low: "#dc2626", clinician: "#2563eb" } as const;

const colour = (l: Landmark) => (l.source !== "auto" ? POINT_COLOURS.clinician : l.confidence < 0.6 ? POINT_COLOURS.low : l.confidence < 0.8 ? POINT_COLOURS.check : POINT_COLOURS.good);

const ACTIVE = "#f97316";

/**
 * Image with an SVG landmark overlay. The SVG uses the image's pixel
 * coordinate system, so stored coordinates are drawn exactly as saved.
 * Drag a point to correct it; in "place" mode a click sets the active point.
 * Optionally draws each measurement's construction (lines, angle arcs) from
 * its endpoint landmarks; the selected measurement is highlighted with its value.
 */
export default function LandmarkCanvas(props: {
  src: string; width: number; height: number; landmarks: Landmark[];
  editable?: boolean; placing?: string | null; onPlace?: (p: Point) => void;
  onMove?: (id: string, p: Point) => void; selected?: string | null; onSelect?: (id: string) => void;
  extra?: React.ReactNode; overlay?: React.ReactNode; showLabels?: boolean; showPoints?: boolean;
  measurements?: MeasurementResult[]; showLines?: boolean; activeMeasurement?: string | null; className?: string;
}) {
  const { src, width, height, landmarks, editable, placing, onPlace, onMove, selected, onSelect, extra, overlay, showLabels = true, showPoints = true, measurements = [], showLines = false, activeMeasurement = null, className = "" } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const shown = useDisplayImage(src);
  const r = Math.max(4, width / 220);
  const byId = new Map(landmarks.map((l) => [l.id, l]));

  const toImg = (e: React.PointerEvent): Point => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM()!.inverse();
    const p = pt.matrixTransform(m);
    return { x: Math.max(0, Math.min(width, p.x)), y: Math.max(0, Math.min(height, p.y)) };
  };

  // Keyboard: arrows nudge the selected landmark by one image pixel (Shift: ten); [ and ] step between landmarks.
  const onKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!editable || placing) return;
    if (e.key === "[" || e.key === "]") {
      if (!landmarks.length) return;
      const i = landmarks.findIndex((l) => l.id === selected);
      const n = e.key === "]" ? (i + 1) % landmarks.length : (i <= 0 ? landmarks.length - 1 : i - 1);
      onSelect?.(landmarks[n].id);
      e.preventDefault();
      return;
    }
    const step = e.shiftKey ? 10 : 1;
    const d = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
    const l = selected ? byId.get(selected) : undefined;
    if (!d || !l || !onMove) return;
    e.preventDefault();
    onMove(l.id, { x: Math.max(0, Math.min(width, l.x + d[0])), y: Math.max(0, Math.min(height, l.y + d[1])) });
  };
  const sel = selected ? byId.get(selected) : undefined;

  // Draw inactive constructions first so the selected one sits on top.
  const drawn = measurements
    .filter((m) => showLines || m.id === activeMeasurement || !!m.points)
    .sort((a, b) => Number(a.id === activeMeasurement) - Number(b.id === activeMeasurement));

  return (
    <>
    <svg ref={svgRef} tabIndex={editable ? 0 : undefined} role={editable ? "application" : "img"} onKeyDown={onKey}
      aria-label={editable ? "Landmark editor. Drag a point, or press ] and [ to choose a landmark and the arrow keys to move it; hold Shift to move faster." : "Photograph with landmarks"}
      viewBox={`0 0 ${width} ${height}`} className={`block h-auto w-full touch-none select-none rounded-[20px] bg-[#0f0c1f] shadow-[0_12px_32px_rgba(76,60,196,0.12)] ${placing ? "cursor-crosshair" : ""} ${className}`}
      onPointerDown={(e) => { if (placing && onPlace) onPlace(toImg(e)); }}
      onPointerMove={(e) => { if (drag && onMove) onMove(drag, toImg(e)); }}
      onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
      {shown.url ? <image href={shown.url} width={width} height={height} preserveAspectRatio="none" /> : (
        <text x={width / 2} y={height / 2} fontSize={Math.max(14, width / 40)} fill="#c4b5fd" textAnchor="middle" dominantBaseline="middle">{shown.failed ? "The photo could not be loaded. Reload the page to try again." : "Loading photo…"}</text>
      )}
      {overlay}
      <g pointerEvents="none">
        {drawn.map((m) => {
          const pts: (Point | undefined)[] = m.points ?? m.endpoints.map((id) => byId.get(id));
          if (!pts.length || pts.some((p) => !p)) return null;
          return <Construction key={m.id} m={m} pts={pts as Point[]} r={r} active={m.id === activeMeasurement || !!m.points} />;
        })}
      </g>
      {extra}
      {showPoints && landmarks.map((l) => (
        <g key={l.id} onPointerDown={(e) => { if (!editable || placing) return; e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag(l.id); onSelect?.(l.id); }}
          className={editable ? "cursor-grab" : ""}>
          <circle cx={l.x} cy={l.y} r={selected === l.id ? r * 1.8 : r} fill={colour(l)} stroke="white" strokeWidth={r / 3} opacity={0.95} />
          {l.confidence < 0.6 && l.source === "auto" && <circle cx={l.x} cy={l.y} r={r * 2.6} fill="none" stroke={POINT_COLOURS.low} strokeWidth={r / 3} strokeDasharray={`${r} ${r / 1.5}`} />}
          {showLabels && <text x={l.x + r * 1.6} y={l.y - r * 1.2} fontSize={r * 2.6} fill="white" stroke="black" strokeWidth={r / 4} paintOrder="stroke">{l.abbreviation}{l.side !== "midline" ? ` ${l.side}` : ""}</text>}
        </g>
      ))}
    </svg>
    {editable && <p className="sr-only" aria-live="polite">{sel ? `${sel.abbreviation}${sel.side !== "midline" ? ` ${sel.side}` : ""} selected at ${Math.round(sel.x)}, ${Math.round(sel.y)}` : ""}</p>}
    </>
  );
}

/** Longest side of the copy drawn on screen; landmark coordinates stay in full-resolution pixels. */
const DISPLAY_MAX = 2560;

/**
 * Decode the full photo off screen and draw a smaller copy only once it is complete.
 * Large DSLR files (up to 6000 px) otherwise paint top-down over a dark frame, which
 * looks like a black-out on slower machines.
 */
function useDisplayImage(src: string): { url: string | null; failed: boolean } {
  const [state, setState] = useState<{ src: string; url: string | null; failed: boolean }>({ src, url: null, failed: false });
  useEffect(() => {
    let alive = true, made: string | null = null;
    (async () => {
      try {
        const img = new Image();
        img.decoding = "async";
        let loadSrc = src;
        const m = /^\/api\/images\/([^/]+)\/file/.exec(src);
        if (m) loadSrc = await resolvePhotoSrc(m[1]);
        img.src = loadSrc;
        await img.decode();
        const long = Math.max(img.naturalWidth, img.naturalHeight);
        let url = src;
        if (long > DISPLAY_MAX) {
          const k = DISPLAY_MAX / long;
          const c = document.createElement("canvas");
          c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
          const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
          if (blob) { made = URL.createObjectURL(blob); url = made; }
        }
        if (alive) setState({ src, url, failed: false }); else if (made) URL.revokeObjectURL(made);
      } catch {
        if (alive) setState({ src, url: null, failed: true });
      }
    })();
    return () => { alive = false; if (made) setTimeout(() => URL.revokeObjectURL(made!), 1000); };
  }, [src]);
  return state.src === src ? state : { url: null, failed: false };
}

function valueText(m: MeasurementResult): string {
  if (m.value === null) return m.normalised ? `${m.normalised.value.toFixed(2)} × ${m.normalised.by}` : "";
  if (m.unit === "deg") return `${m.value.toFixed(1)}°`;
  if (m.unit === "mm") return `${m.flags.includes("estimated_scale") ? "≈ " : ""}${m.value.toFixed(1)} mm`;
  if (m.unit === "%") return `${m.value.toFixed(1)} %`;
  return m.value.toFixed(2);
}

/** Geometry of one measurement: a vertex angle (3 points), two lines (4 points) or a segment (2 points). */
function Construction({ m, pts, r, active }: { m: MeasurementResult; pts: Point[]; r: number; active: boolean }) {
  const stroke = active ? ACTIVE : "rgba(255,255,255,0.7)";
  const sw = active ? r * 0.55 : r * 0.28;
  const dash = active ? undefined : `${r * 0.9} ${r * 0.7}`;
  const font = r * 3.1;
  const label = active ? valueText(m) : "";
  const line = (a: Point, b: Point, key: string) => <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />;
  const tag = (x: number, y: number) => label ? (
    <text x={x} y={y} fontSize={font} fontWeight={700} fill="#fff" stroke="#2a1470" strokeWidth={r * 0.7} paintOrder="stroke" textAnchor="middle" dominantBaseline="middle">{label}</text>
  ) : null;

  if (m.kind === "angle" && pts.length === 3) {
    const [a, v, b] = pts;
    const la = Math.hypot(a.x - v.x, a.y - v.y) || 1, lb = Math.hypot(b.x - v.x, b.y - v.y) || 1;
    const rad = Math.max(r * 3, Math.min(la, lb) * 0.32);
    const ua = { x: (a.x - v.x) / la, y: (a.y - v.y) / la }, ub = { x: (b.x - v.x) / lb, y: (b.y - v.y) / lb };
    const p1 = { x: v.x + ua.x * rad, y: v.y + ua.y * rad }, p2 = { x: v.x + ub.x * rad, y: v.y + ub.y * rad };
    const cross = ua.x * ub.y - ua.y * ub.x;
    const bis = { x: ua.x + ub.x, y: ua.y + ub.y };
    const bl = Math.hypot(bis.x, bis.y) || 1;
    return (
      <g>
        {line(v, a, "a")}{line(v, b, "b")}
        <path d={`M${p1.x} ${p1.y} A${rad} ${rad} 0 0 ${cross > 0 ? 1 : 0} ${p2.x} ${p2.y}`} fill={active ? "rgba(255,111,138,0.18)" : "none"} stroke={stroke} strokeWidth={sw} />
        {tag(v.x + (bis.x / bl) * (rad + font * 1.3), v.y + (bis.y / bl) * (rad + font * 1.3))}
      </g>
    );
  }
  if (pts.length === 4) {
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    return <g>{line(pts[0], pts[1], "a")}{line(pts[2], pts[3], "b")}{tag(mid.x, mid.y - font * 1.1)}</g>;
  }
  if (pts.length === 2) {
    const [a, b] = pts;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    const t = r * 1.6;
    return (
      <g>
        {line(a, b, "s")}
        {line({ x: a.x - n.x * t, y: a.y - n.y * t }, { x: a.x + n.x * t, y: a.y + n.y * t }, "ta")}
        {line({ x: b.x - n.x * t, y: b.y - n.y * t }, { x: b.x + n.x * t, y: b.y + n.y * t }, "tb")}
        {tag((a.x + b.x) / 2 + n.x * font * 1.2, (a.y + b.y) / 2 + n.y * font * 1.2)}
      </g>
    );
  }
  if (pts.length >= 3) {
    return <g><polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />{tag(pts[1].x, pts[1].y - font * 1.4)}</g>;
  }
  return null;
}
