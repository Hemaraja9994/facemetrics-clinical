"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import CameraCapture, { type CaptureResult } from "@/components/CameraCapture";
import { api, imageUrl } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { ModuleId, ViewId } from "@/lib/types";

interface Sess { session: { id: string; subject_id: string; module: ModuleId; timepoint: string }; images: { id: string; view: ViewId }[] }

export default function CapturePage() {
  const { id, view } = useParams<{ id: string; view: ViewId }>();
  const router = useRouter();
  const [err, setErr] = useState("");
  const [s, setS] = useState<Sess | null>(null);
  useEffect(() => { let a = true; api<Sess>(`/api/sessions/${id}`).then((x) => a && setS(x)).catch((e) => a && setErr(e.message)); return () => { a = false; }; }, [id]);

  const views = s ? MODULE_BY_ID[s.session.module].views : [];
  const last = (v: ViewId) => s?.images.filter((i) => i.view === v).at(-1);

  const onCapture = useCallback(async (r: CaptureResult) => {
    setErr("");
    try {
      const fd = new FormData();
      fd.set("session_id", id); fd.set("view", view);
      fd.set("file", new File([r.blob], `${view}.jpg`, { type: "image/jpeg" }));
      fd.set("width", String(r.width)); fd.set("height", String(r.height));
      fd.set("quality_json", JSON.stringify(r.quality)); fd.set("quality_passed", String(r.quality.passed));
      if (r.overrideReason) fd.set("override_reason", r.overrideReason);
      fd.set("camera_json", JSON.stringify(r.camera));
      const img = await api<{ id: string }>("/api/images", { method: "POST", body: fd });
      if (r.landmarks.length) {
        const ls = await api<{ id: string }>(`/api/images/${img.id}/landmarks`, { method: "POST", json: { landmarks: r.landmarks, mesh: r.mesh ?? undefined, source: "auto", model_version: r.modelVersion } });
        await api(`/api/images/${img.id}/measurements`, { method: "POST", json: { landmark_set_id: ls.id, calibration: { kind: "none" } } });
      }
      const fresh = await api<Sess>(`/api/sessions/${id}`);
      setS(fresh);
      const done = new Set(fresh.images.map((i) => i.view));
      const next = MODULE_BY_ID[fresh.session.module].views.find((v) => !done.has(v));
      router.push(next ? `/sessions/${id}/capture/${next}` : `/sessions/${id}`);
    } catch (e) { setErr((e as Error).message); }
  }, [id, view, router]);

  const dock = s && (
    <nav aria-label="Views" className="glass flex gap-2 overflow-x-auto p-2">
      {views.map((v) => {
        const cur = v === view, has = !!last(v);
        return (
          <Link key={v} href={`/sessions/${id}/capture/${v}`} aria-current={cur ? "step" : undefined}
            className={`chip min-h-[44px] shrink-0 whitespace-nowrap ${cur ? "glass-selected !bg-[var(--glass-strong)]" : ""} ${has ? "chip-ok" : ""}`}
            style={{ transform: cur ? "none" : "perspective(400px) rotateX(10deg)" }}>
            {has ? "✓ " : ""}{VIEW_LABELS[v]}
          </Link>
        );
      })}
    </nav>
  );

  const filmstrip = s && (
    <section aria-label="Required views" className="glass p-3">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold text-[var(--paper)]">Required views <span className="num text-[var(--text-muted)]">{views.filter((v) => last(v)).length}/{views.length}</span></span>
        <Link href={`/sessions/${id}`} className="text-[var(--teal-bright)] underline">Session overview</Link>
      </div>
      <ol className="flex gap-3 overflow-x-auto pb-1">
        {views.map((v) => {
          const im = last(v);
          return (
            <li key={v} className="w-28 shrink-0">
              <Link href={im ? `/images/${im.id}` : `/sessions/${id}/capture/${v}`} className={`block overflow-hidden rounded-xl border ${v === view ? "border-[var(--teal-bright)]" : "border-[var(--stroke)]"}`}>
                {im
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={imageUrl(im.id)} alt={VIEW_LABELS[v]} className="aspect-[4/3] w-full object-cover" />
                  : <div className="flex aspect-[4/3] items-center justify-center bg-[var(--ink-2)] text-xs text-[var(--text-faint)]">to capture</div>}
              </Link>
              <span className="mt-1 block truncate text-xs text-[var(--text-muted)]">{im ? "✓ " : ""}{VIEW_LABELS[v]}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <div className="space-y-3">
      <h1 className="sr-only">Guided photography: {VIEW_LABELS[view]}</h1>
      {s && <p className="text-sm text-[var(--text-muted)]"><span className="num">{s.session.subject_id}</span> · {MODULE_BY_ID[s.session.module].name} · {s.session.timepoint}</p>}
      {err && <p className="glass p-3 text-sm text-[var(--danger)]" role="alert">{err}</p>}
      <CameraCapture view={view} onCapture={onCapture} dock={dock} filmstrip={filmstrip} />
    </div>
  );
}
