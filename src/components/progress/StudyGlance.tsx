"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FlaskConical } from "lucide-react";
import { api } from "@/lib/client/api";
import { buildMatrix, retention, todayIST, type StudySessionRow } from "@/lib/progress/study";
import ProgressRing from "./ProgressRing";

/** Dashboard card: enrolment against target, follow-up retention at 3 months, and visits overdue. Opens the study cockpit. */
export default function StudyGlance() {
  const [d, setD] = useState<{ target: number; subjects: number; sessions: StudySessionRow[] } | null>(null);
  useEffect(() => { api<{ target: number; subjects: number; sessions: StudySessionRow[] }>("/api/study").then(setD).catch(() => {}); }, []);
  if (!d) return null;
  const matrix = buildMatrix(d.sessions);
  const r3 = retention(matrix).find((r) => r.tp === "m3");
  const today = todayIST();
  const overdue = matrix.filter((m) => m.next && m.next.due < today).length;
  return (
    <Link href="/study" className="card study-glance" aria-label="Open the study cockpit">
      <ProgressRing value={d.target ? d.subjects / d.target : 0} size={64} stroke={7} label={d.target ? `${d.subjects} of ${d.target} enrolled` : `${d.subjects} enrolled`} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand"><FlaskConical className="size-3.5" aria-hidden />Study cockpit</span>
        <span className="mt-0.5 block font-semibold text-ink">{d.subjects}{d.target ? ` of ${d.target}` : ""} subjects enrolled</span>
        <span className="block truncate text-xs text-muted">
          {r3 && r3.of ? `${Math.round((r3.n / r3.of) * 100)}% seen at 3 months` : "No 3-month visits yet"} · {overdue ? `${overdue} ${overdue === 1 ? "visit" : "visits"} overdue` : "no visits overdue"}
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-brand" aria-hidden />
    </Link>
  );
}
