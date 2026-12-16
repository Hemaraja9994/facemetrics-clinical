"use client";

import Link from "next/link";
import { LineChart, Plus } from "lucide-react";
import { imageUrl } from "@/lib/client/api";
import { summariseSession, timepointLabel, timepointShort, timepointRank, type SubjectProgressRow } from "@/lib/progress/journey";
import { TIMEPOINTS } from "@/lib/modules/registry";
import ProgressRing from "./ProgressRing";

/** The usual follow-up ladder shown on the timeline; other timepoints a session uses are added in order. */
const LADDER = ["pre", "pod7", "m1", "m3", "m6", "m12"];

/**
 * Recovery timeline: one node per timepoint from pre-op to 12 months. A visited node shows its frontal photo
 * (or a completion ring) and links to the session; the first unvisited node is marked as next.
 */
export default function RecoveryTimeline({ data }: { data: SubjectProgressRow }) {
  const used = new Set(data.sessions.map((s) => s.timepoint));
  const points = [...new Set([...LADDER, ...used])].sort((a, b) => timepointRank(a) - timepointRank(b) || a.localeCompare(b));
  const byTp = new Map<string, typeof data.sessions>();
  for (const s of data.sessions) byTp.set(s.timepoint, [...(byTp.get(s.timepoint) ?? []), s]);
  const lastVisited = Math.max(-1, ...points.map((p, i) => (byTp.has(p) ? i : -1)));
  const nextIdx = points.findIndex((p, i) => i > lastVisited && !byTp.has(p) && TIMEPOINTS.includes(p));
  const sid = data.subject_id;

  return (
    <section className="card" aria-labelledby="timeline-h">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="timeline-h" className="h2">Recovery timeline</h2>
        <Link href={`/subjects/${sid}/tracking`} className="btn-secondary !py-1.5 text-sm"><LineChart className="size-4" aria-hidden />Tracking</Link>
      </div>
      <ol className="timeline">
        {points.map((tp, i) => {
          const sessions = byTp.get(tp) ?? [];
          const s = sessions[sessions.length - 1];
          const state = s ? "visited" : i === nextIdx ? "next" : "future";
          const frontal = s ? [...s.images].reverse().find((im) => im.view === "frontal") : undefined;
          const sum = s ? summariseSession(s) : null;
          const body = (
            <>
              <span className="timeline-node">
                {frontal
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={imageUrl(frontal.id)} alt="" loading="lazy" />
                  : sum ? <ProgressRing value={sum.completion} size={44} stroke={5} /> : state === "next" ? <Plus className="size-5" aria-hidden /> : null}
                {sum?.complete && <span className="timeline-tick" aria-hidden>✓</span>}
              </span>
              <span className="timeline-label"><span className="hidden sm:inline">{timepointLabel(tp)}</span><span className="sm:hidden">{timepointShort(tp)}</span></span>
              <span className="timeline-sub">{s ? (sessions.length > 1 ? `${sessions.length} sessions` : `${sum!.captured}/${sum!.required} views`) : state === "next" ? "Next" : ""}</span>
            </>
          );
          return (
            <li key={tp} className={`timeline-item is-${state}`}>
              {s ? <Link href={`/sessions/${s.id}`} className="timeline-hit" aria-label={`${timepointLabel(tp)}: open session`}>{body}</Link>
                : state === "next" ? <Link href={`/subjects/${sid}?tp=${tp}#new-session`} className="timeline-hit" aria-label={`${timepointLabel(tp)}: start this follow-up`}>{body}</Link>
                : <span className="timeline-hit">{body}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
