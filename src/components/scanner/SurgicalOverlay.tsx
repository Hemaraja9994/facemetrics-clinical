"use client";

import type { Point } from "@/lib/types";
import { buildAnatomyLayer } from "@/lib/scanner/anatomy";
import { buildGuidelines } from "@/lib/scanner/guidelines";
import { airwayMetrics, type NostrilContour } from "@/lib/scanner/airway";
import { buildProfileContours } from "@/lib/scanner/profile";
import type { MeshXY } from "@/lib/scanner/mesh";

export interface OverlayFlags {
  midline: boolean;
  interpupillary: boolean;
  stomion: boolean;
  asymmetry: boolean;
  callouts: boolean;
  anatomy: boolean;
  anatomyOpacity: number;
  lens: { x: number; y: number; r: number } | null;
  profile: boolean;
  airway: boolean;
}

export const DEFAULT_OVERLAY: OverlayFlags = {
  midline: true, interpupillary: true, stomion: true, asymmetry: true, callouts: true,
  anatomy: false, anatomyOpacity: 0.55, lens: null, profile: false, airway: false,
};

export default function SurgicalOverlay({
  mesh, width, height, flags, airway,
}: {
  mesh: MeshXY[]; width: number; height: number; flags: OverlayFlags;
  airway?: { right: Point[]; left: Point[]; columellaTop: Point; columellaBase: Point } | null;
}) {
  const sw = Math.max(1.4, width / 520);
  const guides = buildGuidelines(mesh, width, height);
  const anatomy = flags.anatomy || flags.lens ? buildAnatomyLayer(mesh) : null;
  const profile = flags.profile ? buildProfileContours(mesh) : null;
  const metrics = flags.airway && airway ? airwayMetrics(airway.right, airway.left, airway.columellaTop, airway.columellaBase) : null;

  return (
    <g className="surgical-overlay">
      {flags.asymmetry && guides.asymmetry && (
        <g opacity={0.22} pointerEvents="none">
          <polygon points={guides.asymmetry.left.map((p) => `${p.x},${p.y}`).join(" ")} fill="#38bdf8" />
          <polygon points={guides.asymmetry.right.map((p) => `${p.x},${p.y}`).join(" ")} fill="#fb7185" />
        </g>
      )}
      {flags.midline && guides.midline && (
        <line x1={guides.midline[0].x} y1={guides.midline[0].y} x2={guides.midline[1].x} y2={guides.midline[1].y} stroke="#f8fafc" strokeWidth={sw} pointerEvents="none" />
      )}
      {flags.interpupillary && guides.interpupillary && (
        <line x1={guides.interpupillary[0].x} y1={guides.interpupillary[0].y} x2={guides.interpupillary[1].x} y2={guides.interpupillary[1].y} stroke="#e2e8f0" strokeWidth={sw} strokeDasharray={`${sw * 6} ${sw * 5}`} pointerEvents="none" />
      )}
      {flags.stomion && guides.stomion && (
        <line x1={guides.stomion[0].x} y1={guides.stomion[0].y} x2={guides.stomion[1].x} y2={guides.stomion[1].y} stroke="#fde68a" strokeWidth={sw} strokeDasharray={`${sw * 6} ${sw * 5}`} pointerEvents="none" />
      )}
      {flags.callouts && guides.callouts.map((c, i) => (
        <g key={c.id} pointerEvents="none">
          <circle cx={c.at.x} cy={c.at.y} r={sw * 3.2} fill="#5b30d9" stroke="#fff" strokeWidth={sw} />
          <text x={c.at.x + sw * 8} y={c.at.y - sw * 8 - i * Math.max(14, width / 42)} fontSize={Math.max(11, width / 48)} fill="#fff" stroke="#1b1530" strokeWidth={sw * 0.8} paintOrder="stroke">{c.label}</text>
        </g>
      ))}
      {anatomy && (
        <AnatomyDraw anatomy={anatomy} opacity={flags.lens ? 1 : flags.anatomyOpacity} clip={flags.lens} width={width} height={height} sw={sw} />
      )}
      {profile && (
        <g pointerEvents="none">
          <polyline points={profile.dorsum.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#2dd4bf" strokeWidth={sw * 2.2} strokeLinecap="round" />
          <polyline points={profile.tipChain.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#f43f5e" strokeWidth={sw * 2.2} strokeLinecap="round" />
          {profile.nasofacialDeg !== null && <text x={width * 0.06} y={height * 0.08} fontSize={Math.max(13, width / 36)} fill="#99f6e4" fontWeight={700}>Nasofacial {profile.nasofacialDeg.toFixed(1)}°</text>}
          {profile.nasolabialDeg !== null && <text x={width * 0.06} y={height * 0.12} fontSize={Math.max(13, width / 36)} fill="#fda4af" fontWeight={700}>Nasolabial {profile.nasolabialDeg.toFixed(1)}°</text>}
        </g>
      )}
      {flags.airway && airway && metrics && (
        <AirwayDraw airway={airway} metricsNarrow={metrics.narrowed} sw={sw} />
      )}
    </g>
  );
}

function AnatomyDraw({ anatomy, opacity, clip, width, height, sw }: {
  anatomy: NonNullable<ReturnType<typeof buildAnatomyLayer>>;
  opacity: number; clip: { x: number; y: number; r: number } | null; width: number; height: number; sw: number;
}) {
  const clipId = "anatomy-lens-clip";
  return (
    <g opacity={opacity} pointerEvents="none">
      {clip && (
        <defs>
          <clipPath id={clipId}><circle cx={clip.x} cy={clip.y} r={clip.r} /></clipPath>
        </defs>
      )}
      <g clipPath={clip ? `url(#${clipId})` : undefined}>
        {anatomy.cartilages.map((c) => (
          <polygon key={c.id} points={c.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(45,212,191,0.28)" stroke="#5eead4" strokeWidth={sw} />
        ))}
        {anatomy.muscles.map((m) => (
          <polygon key={m.id} points={m.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(251,113,133,0.22)" stroke="#fb7185" strokeWidth={sw * 0.8} />
        ))}
        {anatomy.skeleton.map((s) => (
          <line key={s.id} x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} stroke="#fde68a" strokeWidth={sw} strokeDasharray={`${sw * 4} ${sw * 3}`} />
        ))}
      </g>
      {clip && <circle cx={clip.x} cy={clip.y} r={clip.r} fill="none" stroke="#67e8f9" strokeWidth={sw * 2.4} opacity={0.95} />}
      {clip && <circle cx={clip.x} cy={clip.y} r={clip.r + sw * 3} fill="none" stroke="#22d3ee" strokeWidth={sw} opacity={0.45} />}
      <title>{`Anatomy overlay ${width}×${height}`}</title>
    </g>
  );
}

function AirwayDraw({ airway, metricsNarrow, sw }: {
  airway: { right: Point[]; left: Point[]; columellaTop: Point; columellaBase: Point };
  metricsNarrow: "R" | "L" | "none"; sw: number;
}) {
  const draw = (pts: Point[], side: "R" | "L") => {
    const narrow = metricsNarrow === side;
    return (
      <polygon
        points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
        fill={narrow ? "rgba(244,63,94,0.18)" : "rgba(45,212,191,0.12)"}
        stroke={narrow ? "#f43f5e" : "#2dd4bf"}
        strokeWidth={Math.max(3, sw * 3.2)}
        strokeDasharray={`${sw * 4} ${sw * 3}`}
        filter={narrow ? undefined : undefined}
      />
    );
  };
  return (
    <g pointerEvents="none">
      {draw(airway.right, "R")}
      {draw(airway.left, "L")}
      <line x1={airway.columellaBase.x} y1={airway.columellaBase.y} x2={airway.columellaTop.x} y2={airway.columellaTop.y} stroke="#f8fafc" strokeWidth={sw * 1.6} />
    </g>
  );
}

export function contourFromMeshBasal(mesh: MeshXY[]): { right: Point[]; left: Point[]; columellaTop: Point; columellaBase: Point } | null {
  const tip = mesh[4] ?? mesh[1];
  const sn = mesh[2];
  const alR = mesh[129], alL = mesh[358];
  if (!tip || !sn || !alR || !alL) return null;
  const mk = (cx: number, cy: number, rx: number, ry: number) => {
    const pts: Point[] = [];
    for (let i = 0; i < 20; i++) {
      const t = (i / 20) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
    }
    return pts;
  };
  return {
    right: mk((alR.x + (mesh[98]?.x ?? alR.x)) / 2, (alR.y + sn.y) / 2, Math.abs(alR.x - sn.x) * 0.42, Math.abs(tip.y - sn.y) * 0.38),
    left: mk((alL.x + (mesh[327]?.x ?? alL.x)) / 2, (alL.y + sn.y) / 2, Math.abs(alL.x - sn.x) * 0.42, Math.abs(tip.y - sn.y) * 0.38),
    columellaTop: tip,
    columellaBase: sn,
  };
}

export type { NostrilContour };
