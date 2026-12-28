"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHero } from "@/components/ui";
import { api, imageUrl } from "@/lib/client/api";

const FaceMesh3D = dynamic(() => import("@/components/pose/FaceMesh3D"), { ssr: false });

export default function Studio3DPage() {
  return <Suspense fallback={<p className="text-muted">Loading 3D studio…</p>}><StudioInner /></Suspense>;
}

function StudioInner() {
  const search = useSearchParams();
  const imageId = search.get("image") ?? "";
  const [src, setSrc] = useState<string | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  const [demo, setDemo] = useState(!imageId);
  const [size, setSize] = useState({ width: 720, height: 900 });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!imageId) return;
    api<{ image: { width: number; height: number } }>(`/api/images/${imageId}`)
      .then((d) => { setSize({ width: d.image.width, height: d.image.height }); setSrc(imageUrl(imageId)); setDemo(false); })
      .catch((e) => setErr(e.message));
  }, [imageId]);

  async function onFile(file: File, which: "original" | "follow") {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    if (which === "original") {
      setSrc(url); setDemo(false); setSize({ width: img.naturalWidth, height: img.naturalHeight });
    } else setFollow(url);
  }

  return (
    <div className="space-y-4">
      <PageHero
        title="3D Surface & Relighting Studio"
        subtitle="Orbit, pan and pinch-zoom a facial model. Switch photorealistic, clay and topography views, then sweep the spotlight across the surface."
        actions={<>
          <Link className="btn-on-dark" href="/scanner">Surgical scanner</Link>
          <Link className="btn-ghost-dark" href="/simulator">Simulator</Link>
        </>}
      />
      <section className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => { setDemo(true); setSrc(null); setFollow(null); }}>Use built-in demo model</button>
          <label className="btn-secondary cursor-pointer">Upload patient photo
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f, "original"); }} />
          </label>
          <label className="btn-secondary cursor-pointer">Upload follow-up / simulated photo
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f, "follow"); }} />
          </label>
        </div>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <p className="text-xs text-muted">The demo model is a computer-made head, not a patient. Uploaded photos stay on this device for the 3D view.</p>
      </section>
      <FaceMesh3D src={src} width={size.width} height={size.height} landmarks={[]} followUpSrc={follow} demo={demo} embedded />
    </div>
  );
}
