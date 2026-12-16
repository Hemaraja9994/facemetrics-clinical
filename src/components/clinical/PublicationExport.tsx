"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Download, EyeOff, ShieldAlert, X } from "lucide-react";
import { api } from "@/lib/client/api";
import type { ConsentNow, ConsentScope } from "@/lib/consent";
import { formatDate } from "@/lib/dates";
import { anonymousFileName, defaultEyeBar, eyeBarFromLandmarks, type EyeBar } from "@/lib/publication";
import type { Point } from "@/lib/types";

interface Props {
  imageId: string;
  subjectId: string;
  width: number;
  height: number;
  landmarks: (Point & { id: string })[];
  onClose: () => void;
}

/**
 * Makes a copy of the photo for a paper or a talk: only while publication consent is recorded,
 * with a black bar over the eyes, no landmarks or labels, a random file name and no camera data.
 */
export default function PublicationExport({ imageId, subjectId, width, height, landmarks, onClose }: Props) {
  const [consent, setConsent] = useState<ConsentNow | null>(null);
  const [err, setErr] = useState("");
  const [src, setSrc] = useState<string | null>(null);
  const auto = eyeBarFromLandmarks(landmarks);
  const [bar, setBar] = useState<EyeBar>(() => auto ?? defaultEyeBar(width, height));
  const [mask, setMask] = useState(true);
  const [purpose, setPurpose] = useState("");
  const [done, setDone] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  useEffect(() => {
    api<{ current: Record<ConsentScope, ConsentNow> }>(`/api/subjects/${subjectId}/consent`)
      .then((d) => setConsent(d.current.publication)).catch((e) => setErr(e.message));
  }, [subjectId]);

  const allowed = consent?.status === "given";
  useEffect(() => {
    if (!allowed) return;
    let url = "";
    fetch(`/api/images/${imageId}/publication`, { cache: "no-store" })
      .then(async (r) => { if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "The photo could not be loaded"); return r.blob(); })
      .then((b) => { url = URL.createObjectURL(b); setSrc(url); })
      .catch((e) => setErr(e.message));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [allowed, imageId]);

  function toImage(e: React.PointerEvent): Point {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * width, y: ((e.clientY - r.top) / r.height) * height };
  }
  function down(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toImage(e);
    drag.current = { x: p.x, y: p.y, cx: bar.cx, cy: bar.cy };
  }
  function move(e: React.PointerEvent) {
    if (!drag.current) return;
    const p = toImage(e);
    setBar({ ...bar, cx: drag.current.cx + p.x - drag.current.x, cy: drag.current.cy + p.y - drag.current.y });
  }

  async function save() {
    if (!src) return;
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = width; c.height = height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, width, height);
    if (mask) {
      ctx.save();
      ctx.translate(bar.cx, bar.cy); ctx.rotate(bar.angle);
      ctx.fillStyle = "#000"; ctx.fillRect(-bar.w / 2, -bar.h / 2, bar.w, bar.h);
      ctx.restore();
    }
    // Redrawing on a canvas leaves out the camera's EXIF data, including any GPS position.
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.92));
    if (!blob) return;
    const name = anonymousFileName();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    await api(`/api/images/${imageId}/publication`, { method: "POST", json: { purpose, eyes_masked: mask } }).catch(() => {});
    setDone(`Saved as ${name}. The audit trail records this export.`);
  }

  const deg = Math.round((bar.angle * 180) / Math.PI);
  return (
    <section id="publication" className="card space-y-3" aria-labelledby="pub-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="pub-title" className="h2">Copy for publication</h2>
          <p className="text-xs text-muted">A clean copy with the eyes covered, no landmarks, a random file name and no camera data.</p>
        </div>
        <button type="button" className="btn-secondary !p-2" onClick={onClose} aria-label="Close"><X className="size-4" aria-hidden /></button>
      </div>

      {!consent && !err && <p className="text-sm text-muted">Checking consent…</p>}
      {consent && !allowed && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Publication consent is {consent.status === "withdrawn" ? "withdrawn" : "not recorded"} for this patient.</p>
            <p>Record the signed consent on the <Link className="underline" href={`/subjects/${subjectId}#consent`}>patient page</Link> first. Until then, this photo cannot leave the app for a paper, poster or talk.</p>
          </div>
        </div>
      )}
      {err && <p className="text-sm text-red-700">{err}</p>}

      {allowed && (
        <>
          <p className="text-xs text-emerald-800">Publication consent given{consent?.entry?.signed_on ? ` on ${formatDate(consent.entry.signed_on)}` : ""}{consent?.entry?.form_ref ? ` · form ${consent.entry.form_ref}` : ""}.</p>
          <div className="mx-auto max-w-xl overflow-hidden rounded-xl bg-black/5">
            {src ? (
              <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full touch-none select-none" role="img" aria-label="Preview of the publication copy">
                <image href={src} width={width} height={height} />
                {mask && (
                  <rect x={bar.cx - bar.w / 2} y={bar.cy - bar.h / 2} width={bar.w} height={bar.h} fill="#000"
                    transform={`rotate(${deg} ${bar.cx} ${bar.cy})`} className="cursor-move"
                    onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} />
                )}
              </svg>
            ) : <p className="p-6 text-center text-sm text-muted">Loading photo…</p>}
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mask} onChange={(e) => setMask(e.target.checked)} /> <EyeOff className="size-4 text-muted" aria-hidden /> Cover the eyes</label>
          {mask && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs"><span className="label">Bar length</span><input type="range" className="w-full accent-[#5b30d9]" min={width * 0.1} max={width} value={bar.w} onChange={(e) => setBar({ ...bar, w: +e.target.value })} /></label>
              <label className="block text-xs"><span className="label">Bar height</span><input type="range" className="w-full accent-[#5b30d9]" min={height * 0.02} max={height * 0.3} value={bar.h} onChange={(e) => setBar({ ...bar, h: +e.target.value })} /></label>
              <label className="block text-xs"><span className="label">Tilt {deg}°</span><input type="range" className="w-full accent-[#5b30d9]" min={-30} max={30} value={deg} onChange={(e) => setBar({ ...bar, angle: (+e.target.value * Math.PI) / 180 })} /></label>
            </div>
          )}
          <p className="text-xs text-muted">{auto ? "The bar was placed from the eye landmarks. " : "This view has no eye landmarks, so place the bar yourself. "}Drag it to move it.</p>
          <label className="block"><span className="label">Where it will be used (optional, kept in the audit trail)</span><input className="input" value={purpose} maxLength={200} placeholder="For example, journal figure 2" onChange={(e) => setPurpose(e.target.value)} /></label>
          {!mask && <p className="text-xs text-amber-800">The eyes will be visible. Check that the signed form allows a recognisable photo.</p>}
          <button type="button" className="btn-primary" onClick={save} disabled={!src}><Download className="size-4" aria-hidden /> Save publication copy</button>
          {done && <p className="text-xs text-ink">{done}</p>}
        </>
      )}
    </section>
  );
}
