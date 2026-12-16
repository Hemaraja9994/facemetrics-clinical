"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, ClipboardList, FileSignature, Repeat, ScanFace, UserRound } from "lucide-react";
import { api } from "@/lib/client/api";
import { journeySteps, type StepId, type SubjectProgressRow } from "@/lib/progress/journey";

const ICON: Record<StepId, typeof Camera> = { register: UserRound, history: ClipboardList, capture: Camera, landmarks: ScanFace, report: FileSignature, followup: Repeat };

/** Cache per subject for the life of the page, so moving between a subject's pages doesn't flash. */
const cache = new Map<string, SubjectProgressRow>();

/**
 * The patient journey: Register → History → Capture → Landmarks → Report → Follow-ups.
 * Each step is a link to where that step is done. Scrolls sideways on phones.
 * `refreshKey` can be bumped by a page after it saves something.
 */
export default function JourneyBar({ subjectId, sessionId, current, refreshKey = 0 }: { subjectId: string; sessionId?: string | null; current?: StepId; refreshKey?: string | number }) {
  const [data, setData] = useState<SubjectProgressRow | null>(() => cache.get(subjectId) ?? null);
  useEffect(() => {
    let alive = true;
    api<SubjectProgressRow>(`/api/progress?subject=${encodeURIComponent(subjectId)}`)
      .then((d) => { cache.set(subjectId, d); if (alive) setData(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, [subjectId, refreshKey]);

  if (!data) return <div className="journey journey-loading" aria-hidden />;
  const steps = journeySteps(data, sessionId);
  const done = steps.filter((s) => s.state === "done").length;

  return (
    <nav className="journey" aria-label={`Patient journey, ${done} of ${steps.length} steps done`}>
      <ol>
        {steps.map((s, i) => {
          const Icon = ICON[s.id];
          return (
            <li key={s.id} className={`journey-step is-${s.state} ${current === s.id ? "is-here" : ""}`}>
              {i > 0 && <span className="journey-link" aria-hidden />}
              <Link href={s.href} className="journey-hit" aria-current={current === s.id ? "step" : undefined}>
                <span className="journey-dot">
                  {s.state === "done"
                    ? <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    : <Icon className="size-4" aria-hidden />}
                </span>
                <span className="journey-text">
                  <span className="journey-label">{s.label}</span>
                  <span className="journey-detail">{s.detail}</span>
                </span>
                <span className="sr-only">{s.state === "done" ? "(done)" : s.state === "current" ? "(next step)" : "(to do)"}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
