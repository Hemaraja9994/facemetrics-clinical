"use client";

import { useEffect, useRef, useState } from "react";
import { Info, RotateCcw, X } from "lucide-react";
import type { Landmark } from "@/lib/types";
import { getImageLandmarker } from "@/lib/client/mediapipe";
import { skullParts } from "@/lib/skull";

interface Props {
  /** Address of the stored photo. */
  src: string;
  /** Size the landmarks are stored in (the photo's recorded size). */
  width: number;
  height: number;
  landmarks: Landmark[];
  onClose: () => void;
}

type Status = "loading" | "ready" | "noface" | "failed";

/**
 * Rotatable 3D view of one photo: the on-device face model's mesh, textured with the photo,
 * with the saved landmarks placed on it. Depth comes from the face model's estimate from a
 * single photo, so this is a visual aid only; no measurement uses it.
 */
export default function FaceMesh3D({ src, width, height, landmarks, onClose }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [placed, setPlaced] = useState({ shown: 0, skipped: 0 });
  const [showPoints, setShowPoints] = useState(true);
  const [wire, setWire] = useState(false);
  const [textured, setTextured] = useState(true);
  const [lighting, setLighting] = useState(1.2);
  const [skull, setSkull] = useState(false);
  const [softOpacity, setSoftOpacity] = useState(0.85);
  const api = useRef<{
    setPoints(v: boolean): void; setWire(v: boolean): void; reset(): void;
    setTextured(v: boolean): void; setLighting(v: number): void; setSkull(v: boolean): void; setSoft(v: number): void;
  } | null>(null);

  useEffect(() => { api.current?.setPoints(showPoints); }, [showPoints]);
  useEffect(() => { api.current?.setWire(wire); }, [wire]);
  useEffect(() => { api.current?.setTextured(textured); }, [textured]);
  useEffect(() => { api.current?.setLighting(lighting); }, [lighting]);
  useEffect(() => { api.current?.setSkull(skull); }, [skull]);
  useEffect(() => { api.current?.setSoft(softOpacity); }, [softOpacity]);

  useEffect(() => {
    let stop = false;
    let cleanup = () => {};
    (async () => {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = src;
        await img.decode();
        if (stop) return;
        const lm = await getImageLandmarker();
        const res = lm.detect(img);
        if (stop) return;
        // Largest face, if more than one was found.
        const faces = res.faceLandmarks ?? [];
        if (!faces.length) { setStatus("noface"); return; }
        const span = (f: { x: number; y: number }[]) => Math.max(...f.map((p) => p.y)) - Math.min(...f.map((p) => p.y));
        const face = faces.reduce((a, b) => (span(b) > span(a) ? b : a));

        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { FaceLandmarker } = await import("@mediapipe/tasks-vision");
        if (stop) return;

        const W = img.naturalWidth, H = img.naturalHeight;
        // Centre and scale so the face is about 2 units tall. Depth (z) is in the same units as x.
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
        // The tessellation lists each triangle as three consecutive edges.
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
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
        const mesh = new THREE.Mesh(geo, mat);
        const skullGroup = new THREE.Group();
        const posed = face.map((p, i) => ({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2] }));
        const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.7, transparent: true, opacity: 0.92 });
        for (const part of skullParts(posed)) {
          const bone = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), boneMat);
          bone.position.set(part.cx, part.cy, part.cz - 0.04);
          bone.scale.set(part.sx, part.sy, part.sz);
          skullGroup.add(bone);
        }
        skullGroup.visible = false;
        const wireMat = new THREE.MeshBasicMaterial({ color: 0x5b30d9, wireframe: true, transparent: true, opacity: 0.35 });
        const wireMesh = new THREE.Mesh(geo, wireMat);
        wireMesh.visible = false;

        // Saved landmarks: take depth from the nearest mesh point in the photo; skip points off the mesh.
        const sx = W / width, sy = H / height;
        const near = 0.06 / s; // about 3% of face height, in photo pixels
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
        setPlaced({ shown, skipped });

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x9a90b0, 1.6));
        const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(-1.5, 1.5, 3); scene.add(key);
        scene.add(mesh, wireMesh, points, skullGroup);

        const c = canvas.current!;
        const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0xf4f1fb, 1);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
        const home = () => { camera.position.set(0, 0, 4.6); camera.lookAt(0, 0, 0); };
        home();
        const controls = new OrbitControls(camera, c);
        controls.enablePan = false;
        controls.minDistance = 2.2; controls.maxDistance = 9;
        const render = () => renderer.render(scene, camera);
        controls.addEventListener("change", render);

        const size = () => {
          const w = wrap.current?.clientWidth ?? 400;
          const h = Math.round(Math.min(w * 0.9, 520));
          renderer.setSize(w, h, false);
          c.style.width = "100%"; c.style.height = `${h}px`;
          camera.aspect = w / h; camera.updateProjectionMatrix();
          render();
        };
        size();
        const ro = new ResizeObserver(size);
        if (wrap.current) ro.observe(wrap.current);

        api.current = {
          setPoints(v) { points.visible = v; render(); },
          setWire(v) { wireMesh.visible = v; render(); },
          reset() { controls.reset(); home(); controls.update(); render(); },
          setTextured(v) { mat.map = v ? tex : null; mat.color.set(v ? 0xffffff : 0xd4c4b0); mat.needsUpdate = true; render(); },
          setLighting(v) { key.intensity = v; render(); },
          setSkull(v) { skullGroup.visible = v; render(); },
          setSoft(v) { mat.opacity = v; render(); },
        };
        points.visible = showPoints; wireMesh.visible = wire;
        skullGroup.visible = skull; mat.opacity = softOpacity; key.intensity = lighting;
        controls.saveState();
        setStatus("ready");
        render();

        cleanup = () => {
          api.current = null;
          ro.disconnect(); controls.dispose();
          geo.dispose(); mat.dispose(); wireMat.dispose(); tex.dispose(); dot.dispose(); dotMat.dispose(); boneMat.dispose();
          skullGroup.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
          renderer.dispose();
        };
      } catch {
        if (!stop) setStatus("failed");
      }
    })();
    return () => { stop = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuild only for a new photo or new landmarks
  }, [src, width, height, landmarks]);

  return (
    <section id="view3d" className="card space-y-3" aria-labelledby="v3d-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="v3d-title" className="h2">3D facial reconstruction</h2>
          <p className="text-xs text-muted">Drag to orbit, and pinch or scroll to zoom. Orange dots are the saved landmarks.</p>
        </div>
        <button type="button" className="btn-secondary !p-2" onClick={onClose} aria-label="Close the 3D view"><X className="size-4" aria-hidden /></button>
      </div>

      <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p><span className="font-semibold">Visual counselling aid — relative 3D surface from 2D photo.</span> Depth is the face model&apos;s estimate from this one photo. It is not measured, and no measurement in the app uses it. The skeletal overlay is an anatomical reference drawing, not patient-specific CT or CBCT bone geometry.</p>
      </div>

      <div ref={wrap} className="relative overflow-hidden rounded-2xl border border-line" hidden={status === "noface" || status === "failed"}>
        <canvas ref={canvas} className="block touch-none cursor-grab active:cursor-grabbing" role="img" aria-label="Rotatable 3D face mesh made from this photo, with the saved landmarks" />
        {status === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Building the 3D view…</div>}
      </div>

      {status === "noface" && <p className="rounded-xl bg-[#f4f1fb] p-3 text-sm">The face model found no face mesh in this photo. The 3D view works best on frontal and oblique photos; full side views and chin-up views often have none.</p>}
      {status === "failed" && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">This device could not draw the 3D view. It needs a browser with WebGL turned on.</p>}

      {status === "ready" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showPoints} onChange={(e) => setShowPoints(e.target.checked)} /> Landmarks</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} /> Mesh lines</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={textured} onChange={(e) => setTextured(e.target.checked)} /> Textured</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={skull} onChange={(e) => setSkull(e.target.checked)} /> Skeletal overlay</label>
          <label className="inline-flex items-center gap-1.5 text-xs">Lighting
            <input type="range" min={0.3} max={2.2} step={0.1} value={lighting} onChange={(e) => setLighting(Number(e.target.value))} />
          </label>
          {skull && (
            <label className="inline-flex items-center gap-1.5 text-xs">Soft-tissue opacity
              <input type="range" min={0.15} max={1} step={0.05} value={softOpacity} onChange={(e) => setSoftOpacity(Number(e.target.value))} />
            </label>
          )}
          <button type="button" className="btn-secondary !px-3 !py-1.5" onClick={() => api.current?.reset()}><RotateCcw className="size-3.5" aria-hidden /> Face front</button>
          <span className="text-xs text-muted">
            {placed.shown} landmark{placed.shown === 1 ? "" : "s"} shown{placed.skipped ? `, ${placed.skipped} off the face mesh not shown` : ""}.
          </span>
        </div>
      )}
    </section>
  );
}
