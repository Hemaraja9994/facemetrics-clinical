"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { api } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import { nextAction, sessionToContinue, summariseSession, timepointLabel, type SessionProgressRow } from "@/lib/progress/journey";
import { ModuleIcon } from "@/components/graphics";
import ProgressRing from "./ProgressRing";

/** "Pick up where you left off": the newest unfinished session, preferring your own, with one button to its next step. */
export default function ContinueCard({ me }: { me?: string | null }) {
  const [rows, setRows] = useState<SessionProgressRow[] | null>(null);
  useEffect(() => { api<{ sessions: SessionProgressRow[] }>("/api/progress").then((d) => setRows(d.sessions)).catch(() => setRows([])); }, []);
  if (!rows) return <div className="continue-card is-loading" aria-hidden />;
  const s = sessionToContinue(rows, me);
  if (!s) {
    return (
      <section className="continue-card is-clear" aria-label="Pick up where you left off">
        <Sparkles className="size-6 shrink-0 text-accent-deep" aria-hidden />
        <div className="w-full min-w-0 flex-1"><p className="font-semibold text-ink">Every session is complete</p><p className="text-sm text-muted">Photos, landmark checks, assessments and sign-offs are all done.</p></div>
        <Link href="/subjects/new" className="btn-secondary shrink-0">Register subject</Link>
      </section>
    );
  }
  const sum = summariseSession(s);
  const act = nextAction(s, sum);
  const mod = MODULE_BY_ID[s.module];
  const nextLabel = sum.nextView ? `${act.label}: ${VIEW_LABELS[sum.nextView]}` : act.label;
  return (
    <section className="continue-card" aria-labelledby="continue-h">
      <ProgressRing value={sum.completion} size={64} stroke={7} label={`Session ${Math.round(sum.completion * 100)}% complete`} />
      <div className="w-full min-w-0 flex-1">
        <p id="continue-h" className="text-[11px] font-bold uppercase tracking-wider text-accent-deep">Pick up where you left off</p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate font-semibold text-ink">
          <ModuleIcon module={s.module} className="size-4 shrink-0 text-brand" />{mod?.name ?? s.module} · {timepointLabel(s.timepoint)}
        </p>
        <p className="truncate text-xs text-muted">
          <Link href={`/subjects/${s.subject_id}`} className="link font-mono">{s.subject_id}</Link> · {sum.captured} of {sum.required} views · {sum.checked} of {sum.photos} checked · {s.signed ? "signed" : s.assessed ? "ready to sign" : "no assessment yet"}
        </p>
      </div>
      <Link href={act.href} className="btn-accent continue-go shrink-0">{nextLabel}<ArrowRight className="size-4" aria-hidden /></Link>
    </section>
  );
}
