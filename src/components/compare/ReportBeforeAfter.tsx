"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { landmarkDisplacements, registerLandmarks, STABLE_POINTS } from "@/lib/compare/change";
import { formatDate } from "@/lib/dates";
import { ALL_VIEWS, VIEW_LABELS } from "@/lib/modules/registry";
import type { Landmark, ModuleId, ViewId } from "@/lib/types";
import BeforeAfter from "@/components/compare/BeforeAfter";

interface Row { id: string; view: ViewId; captured_at: string; timepoint: string; module: ModuleId }
interface ImgData { image: { id: string; width: number; height: number }; landmarkSets: { landmarks_json: string }[] }
interface Pair { view: ViewId; a: Row; b: Row; A: ImgData; B: ImgData }

const FIRST: ViewId[] = ["frontal", "basal", "right_lateral", "left_lateral", "right_oblique", "left_oblique"];
const VIEW_ORDER: ViewId[] = [...FIRST, ...ALL_VIEWS.filter((v) => !FIRST.includes(v))];

/** First and latest photograph of each standard view, side by side and aligned, for the follow-up PDF. */
export default function ReportBeforeAfter({ subjectId, sessions, max = 3, onReady }: { subjectId: string; sessions: { id: string; module: string; timepoint: string }[]; max?: number; onReady?: () => void }) {
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const rows: Row[] = [];
      for (const s of sessions) {
        const d = await api<{ images: { id: string; view: ViewId; captured_at: string }[] }>(`/api/sessions/${s.id}`);
        for (const im of d.images) rows.push({ ...im, timepoint: s.timepoint, module: s.module as ModuleId });
      }
      const byView = new Map<ViewId, Row[]>();
      for (const r of rows) byView.set(r.view, [...(byView.get(r.view) ?? []), r]);
      const views = [...byView.keys()].filter((v) => new Set(byView.get(v)!.map((r) => r.timepoint)).size >= 2)
        .sort((x, y) => (VIEW_ORDER.indexOf(x) + 99) % 99 - (VIEW_ORDER.indexOf(y) + 99) % 99).slice(0, max);
      const out: Pair[] = [];
      for (const v of views) {
        const list = byView.get(v)!.sort((p, q) => p.captured_at.localeCompare(q.captured_at));
        const a = list[0], b = list[list.length - 1];
        const [A, B] = await Promise.all([api<ImgData>(`/api/images/${a.id}`), api<ImgData>(`/api/images/${b.id}`)]);
        out.push({ view: v, a, b, A, B });
      }
      if (alive) { setPairs(out); onReady?.(); }
    })().catch(() => alive && setPairs([]));
    return () => { alive = false; };
  }, [subjectId, sessions, max, onReady]);

  if (!pairs) return <p className="text-sm text-muted">Loading photographs…</p>;
  if (!pairs.length) return <p className="text-sm text-muted">Before-and-after photographs appear here once the same view has been photographed at two timepoints.</p>;
  return (
    <div className="space-y-4">
      {pairs.map((p) => {
        const lmA: Landmark[] = p.A.landmarkSets[0] ? JSON.parse(p.A.landmarkSets[0].landmarks_json) : [];
        const lmB: Landmark[] = p.B.landmarkSets[0] ? JSON.parse(p.B.landmarkSets[0].landmarks_json) : [];
        const reg = lmA.length && lmB.length ? registerLandmarks(lmA, lmB, STABLE_POINTS[p.a.module] ?? STABLE_POINTS.default) : null;
        return (
          <div key={p.view} className="break-inside-avoid">
            <h3 className="mb-1 text-sm font-semibold text-ink">{VIEW_LABELS[p.view] ?? p.view}</h3>
            <BeforeAfter compact mode="side" a={p.A.image} b={p.B.image} reg={reg} disp={reg ? landmarkDisplacements(lmA, lmB, reg) : []}
              labelA={`${p.a.timepoint} · ${formatDate(p.a.captured_at)}`} labelB={`${p.b.timepoint} · ${formatDate(p.b.captured_at)}`} />
            {reg && !reg.acceptable && <p className="text-[11px] text-amber-800">Pose or expression differ between these photographs, so the alignment is approximate.</p>}
          </div>
        );
      })}
    </div>
  );
}
