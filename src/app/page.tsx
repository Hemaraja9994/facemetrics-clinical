"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon3D, { MODULE_ICON } from "@/components/Icon3D";
import { api, imageUrl } from "@/lib/client/api";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";

interface SessionRow { id: string; subject_id: string; module: ModuleId; timepoint: string; created_at: string; image_count: number; thumb_id: string | null; views_done: string | null }

const TP: Record<string, string> = { pre: "Preoperative", pod1: "POD 1", pod3: "POD 3", pod7: "POD 7", pod14: "POD 14", m1: "1 month", m3: "3 months", m6: "6 months", m12: "12 months" };

export default function Worklist() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [me, setMe] = useState<{ email: string; role: string } | null>(null);
  useEffect(() => {
    let a = true;
    api<{ email: string; role: string }>("/api/me").then((m) => a && setMe(m)).catch(() => {});
    api<SessionRow[]>("/api/sessions").then((s) => a && setSessions(s)).catch(() => a && setSessions([]));
    return () => { a = false; };
  }, []);

  return (
    <div className="grid gap-[var(--gap)] lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="space-y-4">
        <div>
          <h1 className="h1">Worklist</h1>
          <p className="text-sm text-[var(--text-muted)]">{me ? `Signed in as ${me.email} · ${me.role}` : " "}</p>
        </div>
        {!sessions ? <div className="glass edge-progress h-40" aria-busy="true" /> : sessions.length === 0 ? <EmptyState /> : (
          <ul className="grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 xl:grid-cols-3">
            {sessions.map((s, k) => {
              const mod = MODULE_BY_ID[s.module];
              const done = new Set((s.views_done ?? "").split(",").filter(Boolean));
              const required = mod?.views ?? [];
              const complete = required.every((v) => done.has(v));
              return (
                <li key={s.id} className={k % 3 === 1 ? "xl:translate-y-6" : ""}>
                  <Link href={`/sessions/${s.id}`} className="glass group flex h-full flex-col overflow-hidden transition-[box-shadow] duration-200 hover:glass-selected">
                    <div className="relative aspect-[4/3] bg-[var(--ink-2)]">
                      {s.thumb_id
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={imageUrl(s.thumb_id)} alt="" className="h-full w-full object-cover" loading="lazy" />
                        : <div className="flex h-full items-center justify-center"><Icon3D name={MODULE_ICON[s.module] ?? "face"} size={72} /></div>}
                      <span className={`chip absolute right-3 top-3 ${complete ? "chip-ok" : "chip-gold"}`}>{done.size}/{required.length} views</span>
                    </div>
                    <div className="flex items-center gap-3 p-4">
                      <Icon3D name={MODULE_ICON[s.module] ?? "face"} size={40} />
                      <div className="min-w-0">
                        <div className="num text-base font-semibold text-[var(--paper)]">{s.subject_id}</div>
                        <div className="truncate text-sm text-[var(--text-muted)]">{mod?.name ?? s.module} · {TP[s.timepoint] ?? s.timepoint} · <span className="num">{s.created_at.slice(0, 10)}</span></div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside className="no-print lg:sticky lg:top-24 lg:self-start">
        <div className="glass space-y-4 p-[var(--pad)]">
          <Link href="/sessions/new" className="btn-primary w-full text-base">New session</Link>
          <div className="flex flex-col gap-2 text-sm">
            <Link href="/subjects" className="btn-secondary w-full">All subjects</Link>
            <Link href="/subjects/new" className="btn-secondary w-full">Register subject</Link>
          </div>
          <p className="text-xs text-[var(--text-faint)]">Press Ctrl/Cmd-K to jump to a patient, start a frontal photo, open the last comparison or export.</p>
        </div>
      </aside>
    </div>
  );
}

function EmptyState() {
  const steps: { icon: "camera" | "calipers" | "split"; t: string; d: string }[] = [
    { icon: "camera", t: "Photograph", d: "Guided standard views with quality checks before saving." },
    { icon: "calipers", t: "Measure", d: "Landmarks become angles and ratios; millimetres only after calibration." },
    { icon: "split", t: "Compare", d: "Registered timepoints show change with confidence, never a score." },
  ];
  return (
    <div className="glass p-6 sm:p-8">
      <div className="mx-auto max-w-2xl text-center">
        <FaceWireframe />
        <h2 className="h2 mt-4 text-xl">No sessions yet</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Start with a new session. Three steps:</p>
      </div>
      <ol className="mt-6 grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.t} className="glass flex flex-col items-center gap-2 p-4 text-center">
            <Icon3D name={s.icon} />
            <span className="font-semibold text-[var(--paper)]">{i + 1}. {s.t}</span>
            <span className="text-sm text-[var(--text-muted)]">{s.d}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Static wireframe face with named landmarks (empty state only; no motion, no WebGL). */
function FaceWireframe() {
  const pts: [number, number, string][] = [[100, 40, "g"], [100, 62, "n"], [100, 112, "prn"], [100, 126, "sn"], [100, 150, "sto"], [100, 190, "me"], [74, 82, "en"], [126, 82, "en"], [80, 128, "al"], [120, 128, "al"]];
  return (
    <svg viewBox="0 0 200 220" className="mx-auto h-40 w-40" aria-label="Face outline with clinical landmarks" role="img">
      <ellipse cx="100" cy="112" rx="70" ry="96" fill="none" stroke="rgba(61,204,199,0.45)" strokeWidth="1.2" />
      <path d="M100 16V208" stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
      <path d="M30 82H170M30 128H170" stroke="rgba(255,255,255,0.12)" />
      <path d="M58 82q16-10 32 0M110 82q16-10 32 0M100 62q-6 40-12 62q12 6 24 0q-6-22-12-62M76 150q24 12 48 0" fill="none" stroke="rgba(232,240,243,0.6)" strokeWidth="1.2" />
      {pts.map(([x, y, l], i) => (
        <g key={i}><circle cx={x} cy={y} r="2.6" fill="#3dccc7" /><text x={x + 5} y={y - 4} fontSize="8" fill="rgba(232,240,243,0.75)">{l}</text></g>
      ))}
    </svg>
  );
}
