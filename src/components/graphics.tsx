import { useId } from "react";
import type { ModuleId, ViewId } from "@/lib/types";

/**
 * Hand-drawn SVG graphics for FaceMetrics Clinical: the brand mark, one line
 * icon per surgical module, one head pictogram per standard view, and a
 * decorative landmark-mesh illustration. All are decorative (aria-hidden)
 * and draw in `currentColor` where they sit inside text.
 */

/** Brand mark: face outline with a midline, landmark dots and one measurement line. */
export function FaceMetricsMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const gid = `fm-mark-${useId().replace(/:/g, "")}`; // unique per copy, so a hidden copy can't break a visible one
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7048f0" />
          <stop offset="1" stopColor="#3b1d9e" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gid})`} />
      <path d="M20 7.2c-6.3 0-10.2 4.8-10.2 10.9 0 7.3 4.6 14.7 10.2 14.7s10.2-7.4 10.2-14.7C30.2 12 26.3 7.2 20 7.2Z" fill="none" stroke="#fff" strokeOpacity="0.92" strokeWidth="1.7" />
      <path d="M20 9.5v21" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.1" strokeDasharray="1.4 1.9" />
      <path d="M14.6 17.4 20 23.2l5.4-5.8" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M14.6 17.4h10.8" stroke="#fb923c" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="14.6" cy="17.4" r="1.75" fill="#fff" />
      <circle cx="25.4" cy="17.4" r="1.75" fill="#fff" />
      <circle cx="20" cy="23.2" r="1.75" fill="#fb923c" />
      <circle cx="20" cy="27.6" r="1.3" fill="#fff" />
    </svg>
  );
}

const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Line icon for each surgical module (24 × 24, lucide-style strokes). */
export function ModuleIcon({ module, className = "size-5" }: { module: ModuleId; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      {module === "rhinoplasty" && (
        <g {...STROKE}>
          <path d="M9 2.5c.4 4.3-.9 8.1-4.1 12-.9 1.2.1 2.7 1.7 2.6l2.2-.2c.6 1.3 2.3 1.8 3.6 1" />
          <path d="M8.6 14.9c.9-.6 2.1-.5 2.8.3" />
          <path d="M16 6.5h5M18.5 4v5" strokeWidth="1.5" />
          <path d="M14 21.5h7" strokeDasharray="1.5 2" strokeWidth="1.4" />
        </g>
      )}
      {module === "blepharoplasty_brow" && (
        <g {...STROKE}>
          <path d="M3.5 7.5C7 4.6 15 4.3 20.5 7" />
          <path d="M2.5 14c3.2-4.4 15.8-4.4 19 0-3.2 4.4-15.8 4.4-19 0Z" />
          <circle cx="12" cy="14" r="2.4" />
        </g>
      )}
      {module === "face_neck_lift" && (
        <g {...STROKE}>
          <path d="M9.5 2.5C6 3.6 4.3 7 4.8 11c.4 3.5 2.4 6.3 5.7 7.6l2.2.5" />
          <path d="M12.7 19.1c1.4.2 2.5 1.2 3 2.6" />
          <path d="M7.5 9.5h1.2" />
          <path d="M18 12V4.5M15.5 7 18 4.5 20.5 7" />
        </g>
      )}
      {module === "otoplasty" && (
        <g {...STROKE}>
          <path d="M17 9a5.5 5.5 0 1 0-10.4 2.6c.6 1.4 1.7 2.5 2.4 3.6.8 1.3.4 2.8 1.2 4.1 1 1.6 3.6 1.7 4.6-.2" />
          <path d="M13.7 9.6a2.4 2.4 0 0 0-4.5.9c0 1 .7 1.7 1.6 2.2" />
        </g>
      )}
      {module === "lip" && (
        <g {...STROKE}>
          <path d="M2.5 12.2c2.3-2.9 5-4.3 7.2-3.6l1.4.7c.6.3 1.2.3 1.8 0l1.4-.7c2.2-.7 4.9.7 7.2 3.6" />
          <path d="M2.5 12.2c3.3 4.6 15.7 4.6 19 0" />
          <path d="M2.5 12.2c4 .9 15 .9 19 0" strokeWidth="1.3" />
        </g>
      )}
    </svg>
  );
}

const FRONTAL_FAMILY = new Set<ViewId>(["frontal", "frontal_smile", "frontal_pucker", "nose_wrinkle", "eyes_closed_tight", "brow_raised", "brow_frown"]);
const CLOSE_UP = new Set<ViewId>(["eyes_closed", "eyes_upgaze", "eyes_squint"]);

/** Head pictogram for each standard photographic view (32 × 32). Patient-right views face the viewer's right. */
export function ViewGlyph({ view, className = "size-8" }: { view: ViewId; className?: string }) {
  const mirror = view === "left_lateral" || view === "left_oblique";
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      <g transform={mirror ? "translate(32 0) scale(-1 1)" : undefined}>
        {FRONTAL_FAMILY.has(view) && (
          <g {...s}>
            <path d="M16 4c-5.2 0-8.3 3.9-8.3 8.9 0 6 3.8 12.1 8.3 12.1s8.3-6.1 8.3-12.1C24.3 7.9 21.2 4 16 4Z" />
            {view === "frontal" && <path d="M16 6.5v16.5" strokeDasharray="1 1.8" strokeWidth="1" opacity="0.6" />}
            {view === "eyes_closed_tight" ? <><path d="M11 12.4l2.8.5-2.8.6M21 12.4l-2.8.5 2.8.6" strokeWidth="1.2" /></>
              : <><circle cx="12.4" cy="12.8" r="0.9" fill="currentColor" stroke="none" /><circle cx="19.6" cy="12.8" r="0.9" fill="currentColor" stroke="none" /></>}
            {view === "brow_raised" && <><path d="M10.6 9.4c1-.9 2.4-1 3.4-.4M21.4 9.4c-1-.9-2.4-1-3.4-.4" /><path d="M12.5 6.6h7M13 5.2h6" strokeWidth="1" opacity="0.7" /></>}
            {view === "brow_frown" && <><path d="M10.6 10.2l3.6 1.1M21.4 10.2l-3.6 1.1" /><path d="M15.2 8.6v2.4M16.8 8.6v2.4" strokeWidth="1" opacity="0.8" /></>}
            {view === "nose_wrinkle" ? <path d="M14.6 15.2l1.4.6 1.4-.6M14.8 16.6h2.4" strokeWidth="1.1" /> : <path d="M15.2 17h1.6" />}
            {view === "frontal_smile" ? <path d="M12.8 19.8c1.8 2 4.6 2 6.4 0" />
              : view === "frontal_pucker" ? <circle cx="16" cy="20.4" r="1.3" />
              : <path d="M13.6 20.4h4.8" />}
            <path d="M12 25.5v2.5M20 25.5v2.5" />
          </g>
        )}
        {CLOSE_UP.has(view) && (
          <g {...s}>
            <rect x="3" y="9" width="26" height="14" rx="3" strokeWidth="1.2" opacity="0.55" />
            <path d="M6 13.2c1.6-1 4-1.2 5.8-.4M26 13.2c-1.6-1-4-1.2-5.8-.4" />
            {view === "eyes_closed" && <path d="M6.6 17.2c1.6 1.2 3.8 1.2 5.4 0M20 17.2c1.6 1.2 3.8 1.2 5.4 0" />}
            {view === "eyes_squint" && <path d="M6.6 17.4c1.8-.9 3.6-.9 5.4 0M20 17.4c1.8-.9 3.6-.9 5.4 0M6.8 18.6l1 .9M24.2 18.6l1 .9" />}
            {view === "eyes_upgaze" && <>
              <path d="M6.4 17.2c1.6-1.6 4.2-1.6 5.8 0-1.6 1.6-4.2 1.6-5.8 0ZM19.8 17.2c1.6-1.6 4.2-1.6 5.8 0-1.6 1.6-4.2 1.6-5.8 0Z" />
              <circle cx="9.3" cy="16.4" r="0.9" fill="currentColor" stroke="none" /><circle cx="22.7" cy="16.4" r="0.9" fill="currentColor" stroke="none" />
            </>}
          </g>
        )}
        {view === "posterior" && (
          <g {...s}>
            <path d="M16 4c-5.2 0-8.3 3.9-8.3 8.9 0 6 3.8 12.1 8.3 12.1s8.3-6.1 8.3-12.1C24.3 7.9 21.2 4 16 4Z" />
            <path d="M7.9 12.5c-1.4-.4-2 .9-1.6 2.3.3 1.1 1.1 1.8 2 1.7M24.1 12.5c1.4-.4 2 .9 1.6 2.3-.3 1.1-1.1 1.8-2 1.7" strokeWidth="1.2" />
            <path d="M11 7.5c1.8 1.6 2.6 4.4 2.4 7.4M16 5.8c.6 2.6.6 5.8 0 8.6M21 7.5c-1.8 1.6-2.6 4.4-2.4 7.4" strokeWidth="1" opacity="0.7" />
            <path d="M12 25.5v2.5M20 25.5v2.5" />
          </g>
        )}
        {(view === "right_lateral" || view === "left_lateral" || view === "right_lateral_smile") && (
          <g {...s}>
            <path d="M12.5 4.5c5.3 0 8.8 3.6 8.8 8.4 0 1.1.6 2 2.4 4.4.4.6.1 1.1-.5 1.2l-1.5.3v2c0 1.4-1 2.3-2.4 2.3h-1.6V28" />
            <path d="M12.5 4.5C8.6 4.5 6 7.9 6 12c0 3.1 1.2 5.4 3 7V28" />
            <circle cx="17.8" cy="11.8" r="0.9" fill="currentColor" stroke="none" />
            <path d="M10.4 12.4c.9-.5 1.9-.2 2.2.6.4 1.1-.3 2.4-1.6 2.3" strokeWidth="1.2" />
            {view === "right_lateral_smile" && <path d="M18.4 20.6c.9.8 2 .9 2.9.3" strokeWidth="1.3" />}
          </g>
        )}
        {(view === "right_oblique" || view === "left_oblique") && (
          <g {...s}>
            <path d="M15 4c-5 0-8 3.9-8 8.9 0 6 3.6 12.1 8 12.1 3.2 0 6-3.1 7.4-7l1.8-.6c.4-.2.5-.6.2-.9l-1.7-2c.3-.9.3-1.7.3-2.5C23 7.9 20 4 15 4Z" />
            <circle cx="13.2" cy="12.4" r="0.9" fill="currentColor" stroke="none" />
            <circle cx="19.4" cy="12.4" r="0.9" fill="currentColor" stroke="none" />
            <path d="M15.5 20.4h3.2" />
            <path d="M11 25v3M19 24.5V28" />
          </g>
        )}
        {view === "basal" && (
          <g {...s}>
            <path d="M16 4.5c-6 0-9.5 4.5-9.5 10.3 0 6.6 4.3 12.7 9.5 12.7s9.5-6.1 9.5-12.7C25.5 9 22 4.5 16 4.5Z" />
            <path d="M16 9.5c-3.2 0-5.3 2.9-5.3 5.8 0 1.6 1 2.6 2.4 2.6h5.8c1.4 0 2.4-1 2.4-2.6 0-2.9-2.1-5.8-5.3-5.8Z" />
            <ellipse cx="13.8" cy="15.4" rx="1.2" ry="1.7" transform="rotate(-20 13.8 15.4)" />
            <ellipse cx="18.2" cy="15.4" rx="1.2" ry="1.7" transform="rotate(20 18.2 15.4)" />
            <path d="M12.2 22.2c2.2 1.4 5.4 1.4 7.6 0" />
          </g>
        )}
      </g>
    </svg>
  );
}

/**
 * Decorative landmark-mesh face illustration for the dashboard hero and the
 * sign-in panel. Purely illustrative: no measurement is read from it.
 */
export function FaceMeshArt({ className = "" }: { className?: string }) {
  // A few anchor points on a stylised frontal face (viewBox 0 0 220 260)
  const pts: [number, number][] = [
    [110, 22], [72, 40], [148, 40], [50, 80], [170, 80], [44, 125], [176, 125], [56, 172], [164, 172],
    [80, 212], [140, 212], [110, 236], [80, 104], [140, 104], [94, 104], [126, 104], [110, 98], [110, 150],
    [96, 160], [124, 160], [86, 190], [134, 190], [110, 184], [110, 198], [70, 84], [150, 84], [110, 60],
  ];
  const links: [number, number][] = [
    [0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 11],
    [0, 26], [26, 16], [16, 17], [17, 22], [22, 23], [23, 11], [12, 14], [15, 13], [14, 16], [16, 15],
    [14, 18], [15, 19], [18, 17], [19, 17], [18, 20], [19, 21], [20, 22], [21, 22], [20, 23], [21, 23],
    [24, 12], [25, 13], [1, 24], [2, 25], [24, 26], [25, 26], [3, 12], [4, 13], [5, 18], [6, 19], [7, 20], [8, 21],
  ];
  const gid = `fm-art-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 220 260" className={className} aria-hidden focusable="false">
      <defs>
        <radialGradient id={gid} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="128" rx="104" ry="124" fill={`url(#${gid})`} />
      <path d="M110 18C64 18 40 56 40 104c0 70 34 134 70 134s70-64 70-134C180 56 156 18 110 18Z" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.6" />
      <path d="M110 14v232" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 5" />
      <path d="M36 104h148" stroke="#fff" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 5" />
      {links.map(([a, b], i) => (
        <line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke="#fff" strokeOpacity="0.32" strokeWidth="0.9" />
      ))}
      {/* one highlighted measurement: intercanthal line and nasofrontal-style angle */}
      <line x1={94} y1={104} x2={126} y2={104} stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M110 98 L96 160 M110 98 L124 160" stroke="#fed7aa" strokeWidth="1.4" fill="none" />
      <path d="M104.6 122.4 A25 25 0 0 0 115.4 122.4" stroke="#fed7aa" strokeWidth="1.4" fill="none" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 14 || i === 15 || i === 16 ? 3.6 : 2.4} fill={i === 14 || i === 15 ? "#fb923c" : "#fff"} fillOpacity={i === 14 || i === 15 ? 1 : 0.85} />
      ))}
    </svg>
  );
}
