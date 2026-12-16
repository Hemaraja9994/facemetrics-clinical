"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { imageUrl } from "@/lib/client/api";
import { VIEW_LABELS } from "@/lib/modules/registry";
import { POSE_INSTRUCTIONS, POSE_TARGETS } from "@/lib/pose3d/targets";
import type { ViewId } from "@/lib/types";
import { ViewGlyph } from "@/components/graphics";
import { makeHead } from "@/components/pose/headModel";
import { latestPhotos, RING_VIEWS, ringPosition, SHORT_LABEL } from "./layout";

type P2 = { yaw: number; pitch: number };

interface Props {
  sessionId: string;
  /** The module's standard views (Henderson series). */
  views: ViewId[];
  /** Extra views taken when indicated. */
  optional?: ViewId[];
  images: { id: string; view: ViewId }[];
}

/**
 * The face compass: a 3D head in the middle, and round it one marker for each place the camera stands.
 * Taken views show their photo; the next one pulses. Pointing at a marker turns the head to that view;
 * tapping it opens the camera for that view. Expression and close-up views sit in a row underneath.
 */
export default function FaceCompass({ sessionId, views, optional = [], images }: Props) {
  const photos = latestPhotos(images);
  const all = [...views, ...optional.filter((v) => !views.includes(v))];
  const ring = RING_VIEWS.filter((v) => all.includes(v));
  const others = all.filter((v) => !RING_VIEWS.includes(v));
  const next = views.find((v) => !photos.has(v)) ?? null;
  const done = views.filter((v) => photos.has(v)).length;
  const [focus, setFocus] = useState<ViewId | null>(null);
  const shown = focus ?? next ?? "frontal";

  return (
    <section className="card compass-card" aria-labelledby="compass-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="compass-h" className="h2">Face compass</h2>
        <span className="text-sm font-semibold text-ink">{done} of {views.length} standard views</span>
      </div>
      <div className="progress-track mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={views.length} aria-valuenow={done} aria-label={`${done} of ${views.length} standard views captured`}>
        <span className="progress-fill" style={{ width: `${views.length ? (done / views.length) * 100 : 0}%` }} />
      </div>

      <div className="compass-layout">
        <div className="compass-box">
          <svg className="compass-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <ellipse cx="50" cy="43" rx="39" ry="30" fill="none" stroke="#d9d1f3" strokeWidth="0.5" strokeDasharray="1.4 1.4" vectorEffect="non-scaling-stroke" />
            {ring.filter((v) => v !== "basal").map((v) => {
              const p = ringPosition(v);
              return <line key={v} x1="50" y1="43" x2={p.x} y2={p.y} stroke={photos.has(v) ? "#b9a6f2" : "#ece8f6"} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          <CompassHead pose={POSE_TARGETS[shown]} />
          {ring.map((v) => {
            const p = ringPosition(v);
            const id = photos.get(v);
            const state = id ? "done" : v === next ? "next" : optional.includes(v) && !views.includes(v) ? "optional" : "todo";
            return (
              <Link key={v} href={`/sessions/${sessionId}/capture/${v}`} className={`compass-marker is-${state}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onMouseEnter={() => setFocus(v)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(v)} onBlur={() => setFocus(null)}
                aria-label={`${VIEW_LABELS[v]}: ${id ? "taken, tap to retake" : v === next ? "next view, tap to capture" : "not taken, tap to capture"}`}>
                <span className="compass-disc">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {id ? <img src={imageUrl(id)} alt="" loading="lazy" /> : <ViewGlyph view={v} className="size-[62%]" />}
                  {id && <span className="compass-check" aria-hidden>✓</span>}
                </span>
                <span className="compass-label">{SHORT_LABEL[v] ?? VIEW_LABELS[v]}</span>
              </Link>
            );
          })}
        </div>

        <div className="compass-side">
          <p className="text-[11px] font-bold uppercase tracking-wider text-accent-deep">{focus ? "This view" : next ? "Next view" : "All standard views taken"}</p>
          <p className="mt-0.5 flex items-center gap-2 font-semibold text-ink"><ViewGlyph view={shown} className="size-6 text-brand" />{VIEW_LABELS[shown]}</p>
          <p className="mt-1 text-xs text-muted">{POSE_INSTRUCTIONS[shown]}</p>
          {next && !focus && <Link href={`/sessions/${sessionId}/capture/${next}`} className="btn-accent mt-3 w-full justify-center sm:w-auto"><Camera className="size-4" aria-hidden />Capture {VIEW_LABELS[next]}</Link>}
          {others.length > 0 && (
            <div className="mt-4">
              <p className="label !mb-1.5">Expressions and close-ups</p>
              <ul className="compass-chips">
                {others.map((v) => {
                  const id = photos.get(v);
                  const isOpt = !views.includes(v);
                  return (
                    <li key={v}>
                      <Link href={`/sessions/${sessionId}/capture/${v}`} className={`compass-chip ${id ? "is-done" : v === next ? "is-next" : ""} ${isOpt ? "is-optional" : ""}`}
                        onMouseEnter={() => setFocus(v)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(v)} onBlur={() => setFocus(null)}
                        title={isOpt ? "Extra view, when indicated" : "Standard view"}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {id ? <img src={imageUrl(id)} alt="" className="compass-chip-thumb" loading="lazy" /> : <ViewGlyph view={v} className="size-5 shrink-0" />}
                        <span className="truncate">{VIEW_LABELS[v]}</span>
                        {id && <span className="text-brand" aria-label="taken">✓</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {others.some((v) => !views.includes(v)) && <p className="mt-1.5 text-[11px] text-muted">Dashed views are extras, taken when indicated.</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** The computer-made head (CC0 MakeHuman) turning smoothly to the pose of the view in focus. */
function CompassHead({ pose }: { pose: P2 }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef<P2>({ yaw: pose.yaw, pitch: pose.pitch });
  const [failed, setFailed] = useState(false);
  useEffect(() => { target.current = { yaw: pose.yaw, pitch: pose.pitch }; }, [pose.yaw, pose.pitch]);

  useEffect(() => {
    let stop = false, raf = 0;
    let cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const c = canvas.current!;
        const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xf6f4ff, 0x8a7f99, 1.4));
        const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-2.5, 2.5, 4); scene.add(key);
        const fill = new THREE.DirectionalLight(0xfff1e6, 0.7); fill.position.set(3, 0.5, 3); scene.add(fill);
        const head = await makeHead(THREE);
        if (stop) { renderer.dispose(); return; }
        head.rotation.order = "YXZ";
        scene.add(head);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
        const shown = { yaw: 0, pitch: 0 };
        let dirty = true;
        const size = () => {
          const w = c.clientWidth || 200;
          renderer.setSize(w, w, false);
          camera.aspect = 1;
          const t = Math.tan((camera.fov / 2) * Math.PI / 180);
          camera.position.set(0, 0.05, 3.4 / (2 * t));
          camera.lookAt(0, -0.2, 0);
          camera.updateProjectionMatrix();
          dirty = true;
        };
        size();
        const ro = new ResizeObserver(size);
        ro.observe(c);
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const frame = () => {
          if (stop) return;
          raf = requestAnimationFrame(frame);
          const t = target.current;
          const k = reduce ? 1 : 0.08;
          const ny = shown.yaw + (t.yaw - shown.yaw) * k, np = shown.pitch + (t.pitch - shown.pitch) * k;
          const moved = Math.abs(ny - shown.yaw) + Math.abs(np - shown.pitch) > 0.02;
          shown.yaw = ny; shown.pitch = np;
          if (!moved && !dirty) return;
          dirty = false;
          const r = Math.PI / 180;
          head.rotation.set(-shown.pitch * r, shown.yaw * r, 0);
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(frame);
        cleanup = () => { ro.disconnect(); head.geometry.dispose(); (head.material as { dispose(): void }).dispose(); renderer.dispose(); };
      } catch {
        if (!stop) setFailed(true);
      }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); cleanup(); };
  }, []);

  if (failed) return <div className="compass-head compass-head-fallback" aria-hidden><ViewGlyph view="frontal" className="size-2/3 text-brand" /></div>;
  return <canvas ref={canvas} className="compass-head" role="img" aria-label="3D head turning to the camera position you point at" />;
}

/**
 * A small flat compass for the capture screen: where this view sits among the module's views,
 * which are taken (violet) and which one you are on (orange). Each dot links to that view.
 */
export function MiniCompass({ sessionId, views, current, images }: { sessionId: string; views: ViewId[]; current: ViewId; images: { id: string; view: ViewId }[] }) {
  const photos = latestPhotos(images);
  const ring = RING_VIEWS.filter((v) => views.includes(v) || v === current);
  const others = views.filter((v) => !RING_VIEWS.includes(v));
  const done = views.filter((v) => photos.has(v)).length;
  return (
    <nav className="mini-compass" aria-label={`Views of this session, ${done} of ${views.length} taken`}>
      <div className="mini-compass-box">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
          <ellipse cx="50" cy="43" rx="39" ry="30" fill="none" stroke="#d9d1f3" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx="50" cy="43" r="11" fill="#f3effd" stroke="#d9d1f3" />
          <circle cx="45.5" cy="41" r="1.4" fill="#5b30d9" /><circle cx="54.5" cy="41" r="1.4" fill="#5b30d9" />
          <path d="M46 47.5q4 3 8 0" fill="none" stroke="#5b30d9" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        {ring.map((v) => {
          const p = ringPosition(v);
          const state = v === current ? "current" : photos.has(v) ? "done" : "todo";
          return (
            <Link key={v} href={`/sessions/${sessionId}/capture/${v}`} className={`mini-dot is-${state}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}
              aria-label={`${VIEW_LABELS[v]}${state === "current" ? " (this view)" : state === "done" ? " (taken)" : ""}`} title={VIEW_LABELS[v]} aria-current={state === "current" ? "page" : undefined}>
              {state === "done" ? "✓" : ""}
            </Link>
          );
        })}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{done} of {views.length} views taken</p>
        {others.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {others.map((v) => (
              <li key={v}><Link href={`/sessions/${sessionId}/capture/${v}`} className={`mini-pill ${v === current ? "is-current" : photos.has(v) ? "is-done" : ""}`} aria-current={v === current ? "page" : undefined}>{VIEW_LABELS[v]}</Link></li>
            ))}
          </ul>
        )}
        <Link href={`/sessions/${sessionId}#views`} className="link mt-1.5 inline-block text-xs">Back to the session</Link>
      </div>
    </nav>
  );
}
