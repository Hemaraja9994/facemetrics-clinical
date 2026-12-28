"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { PageHero } from "@/components/ui";
import SurgicalOverlay, { contourFromMeshBasal, DEFAULT_OVERLAY, type OverlayFlags } from "@/components/scanner/SurgicalOverlay";
import ScannerSweep from "@/components/compare/ScannerSweep";
import MirroredProfiles from "@/components/scanner/MirroredProfiles";
import { api, imageUrl } from "@/lib/client/api";
import { detectMeshFromSrc } from "@/lib/client/detectMesh";
import { demoBasalContours } from "@/lib/demo/airway";
import { demoMesh, DEMO_SIZE, type DemoView } from "@/lib/demo/landmarks";
import { demoPhotoDataUrl } from "@/lib/demo/photos";
import { airwayMetrics } from "@/lib/scanner/airway";
import { buildProfileContours } from "@/lib/scanner/profile";
import type { MeshXY } from "@/lib/scanner/mesh";

type Tab = "guidelines" | "anatomy" | "airway" | "profile" | "sweep" | "mirrored";

export default function ScannerPage() {
  return <Suspense fallback={<p className="text-muted">Loading scanner…</p>}><ScannerInner /></Suspense>;
}

function ScannerInner() {
  const search = useSearchParams();
  const imageId = search.get("image") ?? "";
  const svgRef = useRef<SVGSVGElement>(null);
  const [tab, setTab] = useState<Tab>("guidelines");
  const [view, setView] = useState<DemoView>("frontal");
  const [src, setSrc] = useState<string>("");
  const [afterSrc, setAfterSrc] = useState<string>("");
  const [leftSrc, setLeftSrc] = useState<string>("");
  const [mesh, setMesh] = useState<MeshXY[] | null>(null);
  const [size, setSize] = useState(DEMO_SIZE);
  const [flags, setFlags] = useState<OverlayFlags>({ ...DEFAULT_OVERLAY });
  const [lens, setLens] = useState({ x: DEMO_SIZE.width * 0.5, y: DEMO_SIZE.height * 0.46, r: 118 });
  const [demo, setDemo] = useState(!imageId);
  const [err, setErr] = useState("");
  const [dragLens, setDragLens] = useState(false);

  const loadDemo = (next: DemoView) => {
    const url = demoPhotoDataUrl(next);
    setDemo(true); setView(next); setSrc(url); setSize(DEMO_SIZE); setMesh(demoMesh(next));
    setAfterSrc(demoPhotoDataUrl(next === "frontal" ? "frontal" : next));
    setLeftSrc(demoPhotoDataUrl("profile_left"));
    setLens({ x: DEMO_SIZE.width * 0.5, y: DEMO_SIZE.height * 0.46, r: 118 });
    setFlags((f) => ({
      ...f,
      profile: next.startsWith("profile"),
      airway: next === "basal",
      anatomy: next === "frontal" ? f.anatomy : false,
    }));
  };

  useEffect(() => { if (!imageId) loadDemo("frontal"); }, [imageId]);

  useEffect(() => {
    if (!imageId) return;
    (async () => {
      try {
        const d = await api<{ image: { width: number; height: number; view: string } }>(`/api/images/${imageId}`);
        const url = imageUrl(imageId);
        setSrc(url); setDemo(false); setSize({ width: d.image.width, height: d.image.height });
        const found = await detectMeshFromSrc(url);
        setMesh(found?.mesh ?? null);
        if (!found) setErr("No face mesh was found. Guidelines work best on frontal photos; try the demo model if you are exploring the tools.");
      } catch (e) { setErr((e as Error).message); }
    })();
  }, [imageId]);

  async function onFile(file: File, which: "main" | "after" | "left") {
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode();
    if (which === "after") { setAfterSrc(url); return; }
    if (which === "left") { setLeftSrc(url); return; }
    setSrc(url); setDemo(false); setSize({ width: img.naturalWidth, height: img.naturalHeight });
    const found = await detectMeshFromSrc(url);
    setMesh(found?.mesh ?? demoMesh("frontal", img.naturalWidth, img.naturalHeight));
    if (!found) setErr("No face mesh found; showing a fallback overlay. Drag is not available for fallback points.");
    else setErr("");
  }

  const airway = useMemo(() => {
    if (demo && view === "basal") return demoBasalContours(size.width, size.height);
    return mesh ? contourFromMeshBasal(mesh) : null;
  }, [demo, view, mesh, size]);
  const metrics = airway ? airwayMetrics(airway.right, airway.left, airway.columellaTop, airway.columellaBase) : null;
  const profile = mesh ? buildProfileContours(mesh) : null;

  const overlayFlags: OverlayFlags = {
    ...flags,
    lens: tab === "anatomy" ? lens : null,
    anatomy: tab === "anatomy",
    profile: tab === "profile",
    airway: tab === "airway",
    midline: tab === "guidelines" && flags.midline,
    interpupillary: tab === "guidelines" && flags.interpupillary,
    stomion: tab === "guidelines" && flags.stomion,
    asymmetry: tab === "guidelines" && flags.asymmetry,
    callouts: tab === "guidelines" && flags.callouts,
  };

  const toImg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM()!.inverse();
    return pt.matrixTransform(m);
  };

  return (
    <div className="space-y-4">
      <PageHero
        title="Surgical Overlay & Scanner"
        subtitle="Proportion guidelines, anatomy lens, basal airway symmetry, profile contours and a before/after scanner sweep. Visual counselling aid, not a diagnosis."
        actions={<>
          <Link className="btn-on-dark" href="/studio-3d">3D studio</Link>
          <Link className="btn-ghost-dark" href="/simulator">Simulator</Link>
        </>}
      />

      <section className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => loadDemo("frontal")}>Demo frontal</button>
          <button type="button" className="btn-secondary" onClick={() => loadDemo("profile_right")}>Demo profile</button>
          <button type="button" className="btn-secondary" onClick={() => loadDemo("basal")}>Demo basal</button>
          <label className="btn-secondary cursor-pointer">Upload photo
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f, "main"); }} />
          </label>
          <label className="btn-secondary cursor-pointer">Upload after / simulated
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f, "after"); }} />
          </label>
          <label className="btn-secondary cursor-pointer">Upload left profile
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f, "left"); }} />
          </label>
        </div>
        {err && <p className="text-sm text-amber-800">{err}</p>}
        <div className="chip-row" role="tablist" aria-label="Scanner tools">
          {([
            ["guidelines", "Guidelines"],
            ["anatomy", "Anatomy lens"],
            ["airway", "Airway"],
            ["profile", "Profile"],
            ["sweep", "Before / after sweep"],
            ["mirrored", "Mirrored profiles"],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={tab === id} onClick={() => {
              setTab(id);
              if (demo && id === "airway" && view !== "basal") loadDemo("basal");
              if (demo && id === "profile" && !view.startsWith("profile")) loadDemo("profile_right");
              if (demo && id === "mirrored") { setLeftSrc(demoPhotoDataUrl("profile_left")); setSrc(demoPhotoDataUrl("profile_right")); setView("profile_right"); }
            }}>{label}</button>
          ))}
        </div>
      </section>

      {tab !== "sweep" && tab !== "mirrored" && src && mesh && (
        <section className="card space-y-3">
          <svg ref={svgRef} viewBox={`0 0 ${size.width} ${size.height}`} className="block w-full touch-none rounded-2xl bg-black"
            onPointerDown={(e) => { if (tab !== "anatomy") return; setDragLens(true); const p = toImg(e); setLens((l) => ({ ...l, x: p.x, y: p.y })); }}
            onPointerMove={(e) => { if (!dragLens) return; const p = toImg(e); setLens((l) => ({ ...l, x: p.x, y: p.y })); }}
            onPointerUp={() => setDragLens(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <image href={src} width={size.width} height={size.height} />
            <SurgicalOverlay mesh={mesh} width={size.width} height={size.height} flags={overlayFlags} airway={airway} />
          </svg>

          {tab === "guidelines" && (
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={flags.midline} onChange={(e) => setFlags({ ...flags, midline: e.target.checked })} /> Facial midline</label>
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={flags.interpupillary} onChange={(e) => setFlags({ ...flags, interpupillary: e.target.checked })} /> Interpupillary line</label>
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={flags.stomion} onChange={(e) => setFlags({ ...flags, stomion: e.target.checked })} /> Upper-lip / stomion</label>
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={flags.asymmetry} onChange={(e) => setFlags({ ...flags, asymmetry: e.target.checked })} /> Asymmetry wedge</label>
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={flags.callouts} onChange={(e) => setFlags({ ...flags, callouts: e.target.checked })} /> Clinical callouts</label>
            </div>
          )}

          {tab === "anatomy" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold">Anatomy opacity {Math.round(flags.anatomyOpacity * 100)}%
                <input type="range" min={0} max={100} value={Math.round(flags.anatomyOpacity * 100)} onChange={(e) => setFlags({ ...flags, anatomyOpacity: Number(e.target.value) / 100 })} className="mt-1 w-full" />
              </label>
              <p className="text-xs text-muted">Drag the glowing Anatomy Lens across the photo. Cartilage, muscle and skeletal reference lines show inside the circle. Teaching overlay only.</p>
            </div>
          )}

          {tab === "airway" && metrics && (
            <dl className="grid gap-2 text-sm sm:grid-cols-3">
              <div className="rounded-2xl bg-[#f4f1fb] p-3"><dt className="text-xs text-muted">Left vs right airway area ratio</dt><dd className="text-lg font-bold">{metrics.airwayAreaRatioPct.toFixed(1)}%</dd></div>
              <div className="rounded-2xl bg-[#f4f1fb] p-3"><dt className="text-xs text-muted">Columellar deviation angle</dt><dd className="text-lg font-bold">{metrics.columellarDeviationDeg.toFixed(1)}°</dd></div>
              <div className="rounded-2xl bg-[#f4f1fb] p-3"><dt className="text-xs text-muted">Nostril symmetry index</dt><dd className="text-lg font-bold">{metrics.nostrilSymmetryIndex.toFixed(1)}</dd></div>
              <p className="text-xs text-muted sm:col-span-3">Teal dotted outline: reference / more patent airway. Red outline: narrowed or asymmetric side. Basal measures from a 2D photo are descriptive.</p>
            </dl>
          )}

          {tab === "profile" && profile && (
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-2xl bg-[#f4f1fb] p-3"><dt className="text-xs text-muted">Nasofacial angle</dt><dd className="text-lg font-bold">{profile.nasofacialDeg?.toFixed(1) ?? "—"}°</dd></div>
              <div className="rounded-2xl bg-[#f4f1fb] p-3"><dt className="text-xs text-muted">Nasolabial angle</dt><dd className="text-lg font-bold">{profile.nasolabialDeg?.toFixed(1) ?? "—"}°</dd></div>
              <p className="text-xs text-muted sm:col-span-2">Teal: nasal dorsum from nasion to tip. Red: tip–columella–philtrum–upper lip.</p>
            </dl>
          )}
        </section>
      )}

      {tab === "sweep" && src && (
        <section className="card">
          <ScannerSweep beforeSrc={src} afterSrc={afterSrc || src} width={size.width} height={size.height} />
        </section>
      )}

      {tab === "mirrored" && (
        <section className="card space-y-2">
          <MirroredProfiles leftSrc={leftSrc || demoPhotoDataUrl("profile_left")} rightSrc={view === "profile_right" ? src : demoPhotoDataUrl("profile_right")} width={DEMO_SIZE.width} height={DEMO_SIZE.height} />
          <p className="text-xs text-muted">Profiles face inward for counselling. If only one side was photographed, the opposite panel can use a mirrored copy — say so when showing the patient.</p>
        </section>
      )}
    </div>
  );
}
