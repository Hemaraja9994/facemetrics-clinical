"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import type { Pose } from "@/lib/quality/gates";
import type { ViewId } from "@/lib/types";
import { livePoseReliable, POSE_INSTRUCTIONS, POSE_TARGETS, poseCorrections } from "@/lib/pose3d/targets";
import { makeHead } from "./headModel";

interface Props {
  view: ViewId;
  /** Live head pose from the camera. Leave out to show the target only (upload, reference page). */
  live?: Pose | null;
  /** Show the live panel at all (the camera screen). */
  showLive?: boolean;
  /** Mirror the drawing to match a mirrored (selfie) camera preview. */
  mirrored?: boolean;
  /** Hide the written instruction, for a page that shows it elsewhere. */
  hideText?: boolean;
  className?: string;
}

type P3 = { yaw: number; pitch: number; roll: number };
const ZERO: P3 = { yaw: 0, pitch: 0, roll: 0 };
const ease = (a: P3, b: P3, k: number): P3 => ({ yaw: a.yaw + (b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, roll: a.roll + (b.roll - a.roll) * k });
const near = (a: P3, b: P3) => Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) + Math.abs(a.roll - b.roll) < 0.05;

/**
 * 3D pose guide: a computer-made head turns to the target position for the view, and,
 * on the camera screen, a second head beside it follows the patient's live head position.
 * The target head can be dragged to look round it; it springs back when let go.
 * Runs on this device with WebGL; nothing is sent anywhere.
 */
export default function PoseGuide3D({ view, live, showLive = false, mirrored = false, hideText = false, className = "" }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // shared with the render loop without restarting it
  const state = useRef({ target: { ...POSE_TARGETS[view] } as P3, shown: { ...ZERO } as P3, live: null as P3 | null, liveShown: { ...ZERO } as P3, drag: { yaw: 0, pitch: 0 }, dragging: false, dual: showLive, matched: false, dirty: true });
  const reliable = livePoseReliable(view);
  const steps = showLive && live && reliable ? poseCorrections(view, live) : null;
  const matched = !!steps && steps.every((s) => s.done);

  // New view: animate from facing the camera to the new target.
  useEffect(() => {
    const s = state.current;
    s.target = { ...POSE_TARGETS[view] };
    s.shown = { ...ZERO };
    s.dirty = true;
  }, [view]);

  useEffect(() => {
    const s = state.current;
    s.live = live && reliable ? { yaw: live.yaw, pitch: live.pitch, roll: live.roll } : null;
    s.dual = showLive;
    s.matched = matched;
    s.dirty = true;
  }, [live, showLive, matched, reliable]);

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
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xf6f4ff, 0x8a7f99, 1.4));
        const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-2.5, 2.5, 4); scene.add(key);
        const fill = new THREE.DirectionalLight(0xfff1e6, 0.7); fill.position.set(3, 0.5, 3); scene.add(fill);
        const head = await makeHead(THREE);
        if (stop) { renderer.dispose(); return; }
        head.rotation.order = "YXZ";
        scene.add(head);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
        camera.position.set(0, 0.05, 7.2);
        camera.lookAt(0, -0.25, 0);
        setReady(true);

        const size = () => {
          const w = wrap.current?.clientWidth ?? 300;
          const h = Math.round(Math.min(w * (state.current.dual ? 0.62 : 0.9), 340));
          renderer.setSize(w, h, false);
          c.style.width = "100%"; c.style.height = `${h}px`;
          state.current.dirty = true;
        };
        size();
        const ro = new ResizeObserver(size);
        if (wrap.current) ro.observe(wrap.current);

        const apply = (p: P3, extra = { yaw: 0, pitch: 0 }) => {
          const r = Math.PI / 180;
          head.rotation.set(-(p.pitch + extra.pitch) * r, (p.yaw + extra.yaw) * r, -p.roll * r);
        };
        let lastDual = state.current.dual;
        const frame = () => {
          if (stop) return;
          raf = requestAnimationFrame(frame);
          const s = state.current;
          if (s.dual !== lastDual) { lastDual = s.dual; size(); }
          const t2 = ease(s.shown, s.target, 0.07);
          const moved = !near(t2, s.shown);
          s.shown = near(t2, s.target) ? { ...s.target } : t2;
          if (!s.dragging && (Math.abs(s.drag.yaw) > 0.05 || Math.abs(s.drag.pitch) > 0.05)) {
            s.drag = { yaw: s.drag.yaw * 0.85, pitch: s.drag.pitch * 0.85 };
            s.dirty = true;
          }
          let liveMoved = false;
          if (s.live) {
            const l2 = ease(s.liveShown, s.live, 0.3);
            liveMoved = !near(l2, s.liveShown);
            s.liveShown = l2;
          }
          if (!moved && !liveMoved && !s.dirty) return;
          s.dirty = false;
          // Viewports are in CSS pixels; the renderer applies the pixel ratio itself.
          const W = c.width / renderer.getPixelRatio(), H = c.height / renderer.getPixelRatio();
          renderer.setScissorTest(true);
          const panels = s.dual ? 2 : 1;
          const pw = Math.floor(W / panels);
          for (let i = 0; i < panels; i++) {
            const isLive = i === 1;
            // A mirrored canvas is flipped by CSS, so draw the target on the right to keep it on the left on screen.
            const slot = mirrored && panels === 2 ? 1 - i : i;
            renderer.setViewport(slot * pw, 0, pw, H);
            renderer.setScissor(slot * pw, 0, pw, H);
            renderer.setClearColor(isLive ? (s.matched ? 0xd1fae5 : s.live ? 0xfff1e8 : 0xeeedf3) : 0xefeaff, 1);
            renderer.clear();
            camera.aspect = pw / H;
            // Step back far enough that the head and upper neck fit both the height and the width of the panel.
            const t = Math.tan((camera.fov / 2) * Math.PI / 180);
            const dist = Math.max(3.3 / (2 * t), 3.2 / (2 * t * camera.aspect));
            camera.position.set(0, 0.05, dist);
            camera.lookAt(0, -0.2, 0);
            camera.updateProjectionMatrix();
            if (isLive && !s.live) continue;
            apply(isLive ? s.liveShown : s.shown, isLive ? undefined : s.drag);
            renderer.render(scene, camera);
          }
        };
        raf = requestAnimationFrame(frame);

        // Drag the target head to look round it.
        let last: { x: number; y: number } | null = null;
        const down = (e: PointerEvent) => {
          const rect = c.getBoundingClientRect();
          if (state.current.dual && e.clientX - rect.left > rect.width / 2) return;
          last = { x: e.clientX, y: e.clientY }; state.current.dragging = true; c.setPointerCapture(e.pointerId);
        };
        const moveP = (e: PointerEvent) => {
          if (!last) return;
          const k = mirrored ? -1 : 1;
          state.current.drag = {
            yaw: Math.max(-120, Math.min(120, state.current.drag.yaw + k * (e.clientX - last.x) * 0.6)),
            pitch: Math.max(-60, Math.min(60, state.current.drag.pitch - (e.clientY - last.y) * 0.4)),
          };
          last = { x: e.clientX, y: e.clientY }; state.current.dirty = true;
        };
        const up = () => { last = null; state.current.dragging = false; };
        c.addEventListener("pointerdown", down); c.addEventListener("pointermove", moveP);
        c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);

        cleanup = () => {
          ro.disconnect();
          c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", moveP);
          c.removeEventListener("pointerup", up); c.removeEventListener("pointercancel", up);
          head.geometry.dispose(); (head.material as { dispose(): void }).dispose();
          renderer.dispose();
        };
      } catch {
        if (!stop) setFailed(true);
      }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); cleanup(); };
  }, [mirrored]);

  const replay = () => { state.current.shown = { ...ZERO }; state.current.drag = { yaw: 0, pitch: 0 }; state.current.dirty = true; };

  return (
    <div className={`space-y-2 ${className}`}>
      {!failed && (
        <div ref={wrap} className="relative overflow-hidden rounded-2xl border border-line">
          <canvas ref={canvas} className="block touch-none cursor-grab active:cursor-grabbing" style={{ transform: mirrored ? "scaleX(-1)" : undefined }}
            role="img" aria-label={`3D head showing the target position for this view${showLive ? ", beside the patient's current position" : ""}`} />
          {!ready && <div className="absolute inset-0 grid place-items-center text-xs text-muted">Loading 3D head…</div>}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex text-[11px] font-semibold">
            <span className="flex-1 px-2.5 py-1.5 text-brand-deep">Target</span>
            {showLive && <span className={`flex-1 px-2.5 py-1.5 text-right ${matched ? "text-emerald-700" : "text-[#c2410c]"}`}>{!reliable ? "Now (not measured in this view)" : live ? (matched ? "Now: matched" : "Now") : "Now: no face found"}</span>}
          </div>
          <button type="button" onClick={replay} className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-deep shadow-sm hover:bg-white">
            <RotateCcw className="size-3" aria-hidden /> Show the turn
          </button>
        </div>
      )}
      {!hideText && <p className="text-xs text-ink">{POSE_INSTRUCTIONS[view]}</p>}
      {steps && (
        matched
          ? <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><CheckCircle2 className="size-4" aria-hidden /> Head position matches the target.</p>
          : <ul className="space-y-0.5 text-xs">{steps.filter((s) => !s.done).map((s) => <li key={s.text} className="font-semibold text-[#c2410c]">{s.text}</li>)}</ul>
      )}
      {showLive && !reliable && <p className="text-[11px] text-muted">The face model cannot measure head position reliably in this view, so line the patient up with the 3D head by eye.</p>}
      {!failed && <p className="text-[11px] text-muted">Drag the target head to look round it.</p>}
    </div>
  );
}
