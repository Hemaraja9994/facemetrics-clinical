"use client";

import { useEffect, useRef, useState } from "react";

const W = 480, H = 140;

/** Draw a signature with finger, stylus or mouse, or load a picture of one. Gives a PNG data URL. */
export default function SignaturePad({ value, onChange }: { value: string | null; onChange: (png: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    if (value) { const img = new Image(); img.onload = () => { const s = Math.min(W / img.width, H / img.height, 1); ctx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); }; img.src = value; }
  }, [value]);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = e.currentTarget.getContext("2d")!;
    const p = pos(e);
    ctx.strokeStyle = "#1b1530"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    drawing.current = true; setDirty(true);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  function up() { drawing.current = false; }

  function useDrawing() { if (canvas.current) onChange(canvas.current.toDataURL("image/png")); setDirty(false); }
  function clear() { canvas.current?.getContext("2d")?.clearRect(0, 0, W, H); setDirty(false); onChange(null); }
  function load(file: File) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); const s = Math.min(W / img.width, H / img.height, 1);
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); onChange(c.toDataURL("image/png"));
    };
    img.src = url;
  }

  return (
    <div className="space-y-2">
      <canvas ref={canvas} width={W} height={H} className="sig-pad" aria-label="Signature drawing area"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" disabled={!dirty} onClick={useDrawing}>Use this drawing</button>
        <button type="button" className="btn-secondary" onClick={clear}>Clear</button>
        <label className="btn-secondary cursor-pointer">Upload a picture
          <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) load(f); }} />
        </label>
      </div>
      <p className="text-xs text-muted">{value ? "A signature image is set. It appears above your name on reports you sign." : "Optional. Your sign-off is recorded with or without an image."}</p>
    </div>
  );
}
