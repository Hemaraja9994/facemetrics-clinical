"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { VIEW_LABELS } from "@/lib/modules/registry";
import { VIEW_TARGETS } from "@/lib/quality/gates";
import type { ViewId } from "@/lib/types";

const PoseGuide3D = dynamic(() => import("./PoseGuide3D"), { ssr: false });
const VIEWS = Object.keys(VIEW_TARGETS) as ViewId[];

/** Reference page: pick a standard view and watch the 3D head turn to it. */
export default function PoseGuideExplorer() {
  const [view, setView] = useState<ViewId>("right_oblique");
  return (
    <div className="space-y-3">
      <div className="chip-row" role="group" aria-label="View to show">
        {VIEWS.map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
            className="chip">{VIEW_LABELS[v]}</button>
        ))}
      </div>
      <PoseGuide3D view={view} className="mx-auto max-w-xl" />
    </div>
  );
}
