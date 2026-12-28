"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Download, Droplets, Info, RotateCcw, Sun, X } from "lucide-react";
import type { Landmark } from "@/lib/types";
import { getImageLandmarker } from "@/lib/client/mediapipe";
import { skullParts } from "@/lib/skull";
import { makeHead } from "@/components/pose/headModel";
import { CAMERA_SNAPS, cameraSnapPosition, spotlightPosition, viewModeLabel, type CameraSnap, type ViewMode } from "@/lib/studio3d/camera";
import { curvatureVertexColors, vertexCurvature } from "@/lib/studio3d/curvature";

interface Props {
  src?: string | null;
  width?: number;
  height?: number;
  landmarks?: Landmark[];
  followUpSrc?: string | null;
  demo?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}

type Status = "loading" | "ready" | "noface" | "failed";
type ModelBadge = "original" | "simulated";

/**
 * Interactive 3D facial surface: orbit / pan / pinch-zoom, clinical camera snaps,
 * photorealistic, clay and topography modes, and an X/Y spotlight relighting rig.
 * Depth from a single photo is a visual counselling aid only.
 */
export default function FaceMesh3D({
  src = null, width = 0, height = 0, landmarks = [], followUpSrc = null, demo = false, embedded = false, onClose,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [placed, setPlaced] = useState({ shown: 0, skipped: 0 });
  const [showPoints, setShowPoints] = useState(!demo);
  const [wire, setWire] = useState(false);
  const [mode, setMode] = useState<ViewMode>("texture");
  const [skull, setSkull] = useState(false);
  const [softOpacity, setSoftOpacity] = useState(0.92);
  const [spotOn, setSpotOn] = useState(true);
  const [spotX, setSpotX] = useState(0.35);
  const [spotY, setSpotY] = useState(0.25);
  const [badge, setBadge] = useState<ModelBadge>("original");
  const [split, setSplit] = useState(false);
  const [watermark, setWatermark] = useState(true);
  const api = useRef<{
    setPoints(v: boolean): void; setWire(v: boolean): void; reset(): void; snap(id: CameraSnap): void;
    setMode(v: ViewMode): void; setSkull(v: boolean): void; setSoft(v: number): void;
    setSpot(on: boolean, x: number, y: number): void; setBadge(v: ModelBadge): void; setSplit(v: boolean): void;
    exportPng(mark: boolean): void;
  } | null>(null);

  useEffect(() => { api.current?.setPoints(showPoints); }, [showPoints]);
  useEffect(() => { api.current?.setWire(wire); }, [wire]);
  useEffect(() => { api.current?.setMode(mode); }, [mode]);
  useEffect(() => { api.current?.setSkull(skull); }, [skull]);
  useEffect(() => { api.current?.setSoft(softOpacity); }, [softOpacity]);
  useEffect(() => { api.current?.setSpot(spotOn, spotX, spotY); }, [spotOn, spotX, spotY]);
  useEffect(() => { api.current?.setBadge(badge); }, [badge]);
  useEffect(() => { api.current?.setSplit(split); }, [split]);

  useEffect(() => {
    let stop = false;
    let cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (stop) return;

        const built = demo || !src
          ? await buildDemoMesh(THREE)
          : await buildPhotoMesh(THREE, src, width, height, landmarks);
        if (stop) { built.dispose(); return; }
        if (built.kind === "noface") { setStatus("noface"); return; }

        let follow: BuiltMesh | null = null;
        if (followUpSrc) {
          const next = await buildPhotoMesh(THREE, followUpSrc, width || built.width, height || built.height, []);
          if (next.kind === "mesh") follow = next;
          else next.dispose();
        }

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x8d86a3, 0.85));
        const key = new THREE.SpotLight(0xffffff, 2.4, 18, Math.PI / 5, 0.35, 1);
        key.position.set(1.4, 1.2, 3.2);
        key.target.position.set(0, 0, 0);
        scene.add(key, key.target);
        const fill = new THREE.DirectionalLight(0xfff4ea, 0.35);
        fill.position.set(-2, 0.4, 2);
        scene.add(fill);

        const clay = new THREE.MeshStandardMaterial({ color: 0xc5c8ce, roughness: 0.58, metalness: 0.08, side: THREE.DoubleSide });
        const topo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.18, side: THREE.DoubleSide });
        const photoMat = built.photoMaterial;
        const mesh = new THREE.Mesh(built.geometry, photoMat);
        const followMesh = follow ? new THREE.Mesh(follow.geometry, follow.photoMaterial) : null;
        if (followMesh) { followMesh.visible = false; followMesh.position.x = 0; }

        const skullGroup = new THREE.Group();
        const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.7, transparent: true, opacity: 0.92 });
        for (const part of skullParts(built.posed)) {
          const bone = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), boneMat);
          bone.position.set(part.cx, part.cy, part.cz - 0.04);
          bone.scale.set(part.sx, part.sy, part.sz);
          skullGroup.add(bone);
        }
        skullGroup.visible = false;
        const wireMat = new THREE.MeshBasicMaterial({ color: 0x5b30d9, wireframe: true, transparent: true, opacity: 0.35 });
        const wireMesh = new THREE.Mesh(built.geometry, wireMat);
        wireMesh.visible = false;
        scene.add(mesh, wireMesh, built.points, skullGroup);
        if (followMesh) scene.add(followMesh);

        const c = canvas.current!;
        const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0xf4f1fb, 1);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
        const home = () => { const p = cameraSnapPosition("frontal"); camera.position.set(p.x, p.y, p.z); camera.lookAt(0, 0, 0); };
        home();
        const controls = new OrbitControls(camera, c);
        controls.enablePan = true;
        controls.enableDamping = false;
        controls.minDistance = 1.8;
        controls.maxDistance = 10;
        controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

        let currentMode: ViewMode = mode;
        let currentBadge: ModelBadge = badge;
        let splitOn = split;
        const originalColor = built.geometry.getAttribute("color") ?? null;
        const topoColor = topographyAttribute(THREE, built.geometry);
        const applySurfaceColors = (v: ViewMode) => {
          if (v === "topography" && topoColor) built.geometry.setAttribute("color", topoColor);
          else if (originalColor) built.geometry.setAttribute("color", originalColor);
        };
        const applyMode = (v: ViewMode) => {
          currentMode = v;
          const target = currentBadge === "simulated" && followMesh ? followMesh : mesh;
          const other = target === mesh ? followMesh : mesh;
          if (other) other.visible = splitOn;
          applySurfaceColors(v);
          switch (v) {
            case "texture":
              mesh.material = photoMat;
              if (followMesh && follow) followMesh.material = follow.photoMaterial;
              clay.roughness = 0.58;
              break;
            case "clay":
              mesh.material = clay;
              if (followMesh) followMesh.material = clay;
              break;
            case "topography":
              mesh.material = topo;
              if (followMesh) followMesh.material = topo;
              break;
            default: {
              const neverMode: never = v;
              return neverMode;
            }
          }
          photoMat.opacity = softOpacity;
        };
        const applyBadge = (v: ModelBadge) => {
          currentBadge = v;
          if (!followMesh) return;
          mesh.visible = v === "original" || splitOn;
          followMesh.visible = v === "simulated" || splitOn;
          if (splitOn) { mesh.position.x = -1.15; followMesh.position.x = 1.15; }
          else { mesh.position.x = 0; followMesh.position.x = 0; }
        };
        const applySplit = (v: boolean) => {
          splitOn = v;
          if (!followMesh) {
            mesh.position.x = 0;
            return;
          }
          applyBadge(currentBadge);
        };
        const applySpot = (on: boolean, x: number, y: number) => {
          const p = spotlightPosition(x, y);
          key.position.set(p.x, p.y, p.z);
          key.intensity = on ? (currentMode === "texture" ? 1.6 : 2.6) : 0.4;
          fill.intensity = on ? 0.25 : 0.7;
        };

        const render = () => renderer.render(scene, camera);
        controls.addEventListener("change", render);

        const size = () => {
          const w = wrap.current?.clientWidth ?? 400;
          const h = Math.round(Math.min(Math.max(w * 0.92, 280), embedded ? 560 : 520));
          renderer.setSize(w, h, false);
          c.style.width = "100%";
          c.style.height = `${h}px`;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          render();
        };
        size();
        const ro = new ResizeObserver(size);
        if (wrap.current) ro.observe(wrap.current);

        const snap = (id: CameraSnap) => {
          const p = cameraSnapPosition(id);
          camera.position.set(p.x, p.y, p.z);
          controls.target.set(0, 0, 0);
          controls.update();
          render();
        };

        api.current = {
          setPoints(v) { built.points.visible = v; render(); },
          setWire(v) { wireMesh.visible = v; render(); },
          reset() { controls.reset(); home(); controls.update(); render(); },
          snap,
          setMode(v) { applyMode(v); render(); },
          setSkull(v) { skullGroup.visible = v; render(); },
          setSoft(v) { photoMat.opacity = v; clay.opacity = v; clay.transparent = v < 0.99; render(); },
          setSpot(on, x, y) { applySpot(on, x, y); render(); },
          setBadge(v) { applyBadge(v); render(); },
          setSplit(v) { applySplit(v); render(); },
          exportPng(mark) {
            render();
            const out = document.createElement("canvas");
            out.width = c.width; out.height = c.height;
            const ctx = out.getContext("2d")!;
            ctx.drawImage(c, 0, 0);
            if (mark) {
              ctx.fillStyle = "rgba(27,21,48,0.55)";
              ctx.fillRect(12, out.height - 36, Math.min(out.width - 24, 420), 24);
              ctx.fillStyle = "#fff";
              ctx.font = "600 13px sans-serif";
              ctx.fillText("FaceMetrics Clinical • Private 3D Medical Model", 20, out.height - 19);
            }
            const a = document.createElement("a");
            a.href = out.toDataURL("image/png");
            a.download = "facemetrics-3d-snapshot.png";
            a.click();
          },
        };
        built.points.visible = showPoints;
        wireMesh.visible = wire;
        skullGroup.visible = skull;
        applyMode(mode);
        applySpot(spotOn, spotX, spotY);
        applySplit(split);
        applyBadge(badge);
        controls.saveState();
        setPlaced({ shown: built.shown, skipped: built.skipped });
        setStatus("ready");
        render();

        cleanup = () => {
          api.current = null;
          ro.disconnect();
          controls.dispose();
          built.dispose();
          follow?.dispose();
          clay.dispose(); topo.dispose(); wireMat.dispose(); boneMat.dispose();
          skullGroup.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
          renderer.dispose();
        };
      } catch {
        if (!stop) setStatus("failed");
      }
    })();
    return () => { stop = true; cleanup(); };
    // Rebuild when the source photo or demo flag changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, width, height, landmarks, followUpSrc, demo]);

  const showSpot = mode !== "texture" || spotOn;

  return (
    <section id="view3d" className="card space-y-3" aria-labelledby="v3d-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="v3d-title" className="h2">3D Surface & Relighting Studio</h2>
          <p className="text-xs text-muted">Drag to orbit, two-finger drag to pan, pinch or scroll to zoom. Snap a clinical camera angle, then inspect clay or topography with the spotlight.</p>
        </div>
        {onClose && <button type="button" className="btn-secondary !p-2" onClick={onClose} aria-label="Close the 3D view"><X className="size-4" aria-hidden /></button>}
      </div>

      <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p><span className="font-semibold">Visual counselling aid — relative 3D surface from 2D photo or the built-in demo model.</span> Depth is estimated, not measured. The skeletal overlay is a teaching drawing, not CT or CBCT bone geometry.</p>
      </div>

      <div ref={wrap} className="relative overflow-hidden rounded-2xl border border-line bg-[#f4f1fb]" hidden={status === "noface" || status === "failed"}>
        <canvas ref={canvas} className="block touch-none cursor-grab active:cursor-grabbing" role="img" aria-label="Rotatable 3D facial model" />
        {status === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Building the 3D view…</div>}
        {status === "ready" && (
          <div className="absolute right-2 top-2 flex gap-1">
            {([
              ["texture", Sun, "Photorealistic texture"],
              ["clay", Box, "Clay / clinical mesh"],
              ["topography", Droplets, "Topography / curvature"],
            ] as const).map(([id, Icon, label]) => (
              <button key={id} type="button" title={label} aria-label={label} aria-pressed={mode === id}
                className={`grid size-10 place-items-center rounded-full border ${mode === id ? "border-brand bg-brand text-white" : "border-white/70 bg-white/90 text-brand-deep"}`}
                onClick={() => setMode(id)}>
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
        )}
        {status === "ready" && watermark && (
          <p className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-[#1b1530]/60 px-2.5 py-1 text-[10px] font-semibold text-white">FaceMetrics Clinical • Private 3D Medical Model</p>
        )}
        {status === "ready" && (
          <p className="pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-brand-deep">{badge === "original" ? "Original Model" : "Simulated / Follow-Up"} · {viewModeLabel(mode)}</p>
        )}
      </div>

      {status === "noface" && <p className="rounded-xl bg-[#f4f1fb] p-3 text-sm">The face model found no face mesh in this photo. The 3D view works best on frontal and oblique photos. You can still open the built-in demo model from 3D Studio.</p>}
      {status === "failed" && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">This device could not draw the 3D view. It needs a browser with WebGL turned on.</p>}

      {status === "ready" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CAMERA_SNAPS.map((s) => (
              <button key={s.id} type="button" className="btn-secondary !min-h-10 !px-3 !py-1.5 text-xs" onClick={() => (s.id === "reset" ? api.current?.reset() : api.current?.snap(s.id))}>
                {s.id === "reset" ? <RotateCcw className="size-3.5" aria-hidden /> : null}{s.label}
              </button>
            ))}
          </div>

          {showSpot && (
            <div className="grid gap-2 rounded-2xl bg-[#f8f6fd] p-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-ink">Spotlight Width (X)
                <input type="range" min={-1} max={1} step={0.02} value={spotX} onChange={(e) => setSpotX(Number(e.target.value))} className="mt-1 w-full" />
              </label>
              <label className="text-xs font-semibold text-ink">Spotlight Height (Y)
                <input type="range" min={-1} max={1} step={0.02} value={spotY} onChange={(e) => setSpotY(Number(e.target.value))} className="mt-1 w-full" />
              </label>
              <label className="inline-flex items-center gap-2 text-xs sm:col-span-2">
                <input type="checkbox" checked={spotOn} onChange={(e) => setSpotOn(e.target.checked)} /> Spotlight intensity
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <div className="seg" role="group" aria-label="Model badge">
              <button type="button" aria-pressed={badge === "original"} onClick={() => setBadge("original")}>Original Model</button>
              <button type="button" aria-pressed={badge === "simulated"} onClick={() => setBadge("simulated")}>Simulated / Follow-Up</button>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} /> Split-screen comparison</label>
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} /> Watermark</label>
            <button type="button" className="btn-primary !min-h-10 !px-3 !py-1.5 text-xs" onClick={() => api.current?.exportPng(watermark)}>
              <Download className="size-3.5" aria-hidden /> Export / Share PNG Snapshot
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showPoints} onChange={(e) => setShowPoints(e.target.checked)} /> Landmarks</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} /> Mesh lines</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={skull} onChange={(e) => setSkull(e.target.checked)} /> Skeletal overlay</label>
            {skull && (
              <label className="inline-flex items-center gap-1.5 text-xs">Soft-tissue opacity
                <input type="range" min={0.15} max={1} step={0.05} value={softOpacity} onChange={(e) => setSoftOpacity(Number(e.target.value))} />
              </label>
            )}
            {!demo && (
              <span className="text-xs text-muted">
                {placed.shown} landmark{placed.shown === 1 ? "" : "s"} shown{placed.skipped ? `, ${placed.skipped} off the face mesh not shown` : ""}.
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

interface BuiltMesh {
  kind: "mesh" | "noface";
  geometry: import("three").BufferGeometry;
  photoMaterial: import("three").MeshStandardMaterial;
  points: import("three").Group;
  posed: { x: number; y: number; z: number }[];
  shown: number;
  skipped: number;
  width: number;
  height: number;
  dispose(): void;
}

async function buildPhotoMesh(
  THREE: typeof import("three"), src: string, width: number, height: number, landmarks: Landmark[],
): Promise<BuiltMesh> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const lm = await getImageLandmarker();
  const res = lm.detect(img);
  const faces = res.faceLandmarks ?? [];
  if (!faces.length) return emptyBuilt();
  const span = (f: { x: number; y: number }[]) => Math.max(...f.map((p) => p.y)) - Math.min(...f.map((p) => p.y));
  const face = faces.reduce((a, b) => (span(b) > span(a) ? b : a));
  const { FaceLandmarker } = await import("@mediapipe/tasks-vision");

  const W = img.naturalWidth, H = img.naturalHeight;
  const xs = face.map((p) => p.x * W), ys = face.map((p) => p.y * H);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const s = 2 / (Math.max(...ys) - Math.min(...ys));
  const zs = face.map((p) => p.z * W);
  const zMid = (Math.min(...zs) + Math.max(...zs)) / 2;
  const pos = new Float32Array(face.length * 3);
  const uv = new Float32Array(face.length * 2);
  face.forEach((p, i) => {
    pos[i * 3] = (p.x * W - cx) * s;
    pos[i * 3 + 1] = -(p.y * H - cy) * s;
    pos[i * 3 + 2] = -(p.z * W - zMid) * s;
    uv[i * 2] = p.x; uv[i * 2 + 1] = 1 - p.y;
  });
  const tess = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
  const idx: number[] = [];
  for (let i = 0; i + 2 < tess.length; i += 3) idx.push(tess[i].start, tess[i + 1].start, tess[i + 2].start);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });

  const posed = face.map((_, i) => ({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2] }));
  const sx = width ? W / width : 1, sy = height ? H / height : 1;
  const near = 0.06 / s;
  const points = new THREE.Group();
  const dot = new THREE.SphereGeometry(0.028, 12, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  let shown = 0, skipped = 0;
  for (const l of landmarks) {
    const px = l.x * sx, py = l.y * sy;
    let best = -1, bd = Infinity;
    for (let i = 0; i < face.length; i++) {
      const d = Math.hypot(xs[i] - px, ys[i] - py);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0 || bd > near) { skipped++; continue; }
    const m = new THREE.Mesh(dot, dotMat);
    m.position.set((px - cx) * s, -(py - cy) * s, pos[best * 3 + 2] + 0.02);
    points.add(m);
    shown++;
  }

  return {
    kind: "mesh", geometry: geo, photoMaterial: mat, points, posed, shown, skipped, width: W, height: H,
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); dot.dispose(); dotMat.dispose(); },
  };
}

async function buildDemoMesh(THREE: typeof import("three")): Promise<BuiltMesh> {
  const head = await makeHead(THREE);
  const geo = head.geometry;
  geo.computeVertexNormals();
  const mat = head.material as import("three").MeshStandardMaterial;
  mat.vertexColors = true;
  mat.roughness = 0.62;
  mat.side = THREE.DoubleSide;
  const points = new THREE.Group();
  return {
    kind: "mesh", geometry: geo, photoMaterial: mat, points, posed: [], shown: 0, skipped: 0, width: 720, height: 900,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

function topographyAttribute(THREE: typeof import("three"), geo: import("three").BufferGeometry) {
  const pos = geo.getAttribute("position");
  const nrm = geo.getAttribute("normal");
  const idx = geo.getIndex();
  if (!pos || !nrm || !idx) return null;
  const curv = vertexCurvature(pos.array as ArrayLike<number>, idx.array as ArrayLike<number>, nrm.array as ArrayLike<number>);
  return new THREE.BufferAttribute(curvatureVertexColors(curv), 3);
}

function emptyBuilt(): BuiltMesh {
  return {
    kind: "noface",
    geometry: null as unknown as import("three").BufferGeometry,
    photoMaterial: null as unknown as import("three").MeshStandardMaterial,
    points: null as unknown as import("three").Group,
    posed: [], shown: 0, skipped: 0, width: 0, height: 0,
    dispose() {},
  };
}
