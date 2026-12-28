"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Box, CalendarDays, ClipboardCheck, Image as ImageIcon, Layers, ScanSearch, Sparkles, UserPlus, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { MODULES, MODULE_BY_ID } from "@/lib/modules/registry";
import { ModuleIcon } from "@/components/graphics";
import type { ModuleId } from "@/lib/types";
import { ActionLink, PageHero, StatTile } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/dates";
import DashboardPanels from "@/components/DashboardPanels";
import ContinueCard from "@/components/progress/ContinueCard";
import StudyGlance from "@/components/progress/StudyGlance";
import ProgressRing from "@/components/progress/ProgressRing";
import { summariseSession, timepointLabel, type SessionProgressRow } from "@/lib/progress/journey";

interface SessionRow { id: string; subject_id: string; module: ModuleId; timepoint: string; created_at: string; image_count: number }
interface Me { email: string; displayName: string | null; role: string }

export default function Dashboard() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState("");
  const [progress, setProgress] = useState<Map<string, SessionProgressRow>>(new Map());
  useEffect(() => {
    api<{ sessions: SessionProgressRow[] }>("/api/progress").then((d) => setProgress(new Map(d.sessions.map((s) => [s.id, s])))).catch(() => {});
    api<Me>("/api/me").then(setMe).catch((e) => setErr(e.message));
    api<SessionRow[]>("/api/sessions").then(setSessions).catch(() => setSessions([]));
  }, []);

  const name = me?.displayName || me?.email || "";
  const photos = sessions ? sessions.reduce((sum, session) => sum + session.image_count, 0) : null;
  const latest = sessions && sessions.length ? formatDate(sessions[0].created_at) : "—";

  return (
    <div className="space-y-5">
      <PageHero
        art
        title={name ? `Hello, ${name}` : "Hello"}
        subtitle={<><span className="block text-lg font-semibold">welcome back!</span>{me ? <span className="mt-1 block">Signed in as {me.email} ({me.role})</span> : <span className="mt-1 block">{err || "…"}</span>}</>}
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ContinueCard me={me?.email} />
        <StudyGlance />
      </div>

      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
        <StatTile tone="blue" icon={Layers} label="Sessions" value={sessions ? String(sessions.length) : "—"} />
        <StatTile tone="pink" icon={ImageIcon} label="Photos" value={photos === null ? "—" : String(photos)} />
        <StatTile tone="orange" icon={CalendarDays} label="Latest" value={latest} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ActionLink href="/subjects/new" title="Register subject" tone="indigo" icon={UserPlus} />
        <ActionLink href="/subjects" title="All subjects" tone="blue" icon={Users} />
        <ActionLink href="/reliability" title="Reliability studies" tone="indigo" icon={ClipboardCheck} />
        <ActionLink href="/reference" title="Reference & protocol" tone="coral" icon={BookOpen} />
        <ActionLink href="/studio-3d" title="3D relighting studio" tone="indigo" icon={Box} />
        <ActionLink href="/scanner" title="Surgical scanner" tone="blue" icon={ScanSearch} />
        <ActionLink href="/simulator" title="Surgery simulator" tone="coral" icon={Sparkles} />
      </div>

      <DashboardPanels />

      <section aria-labelledby="modules-h">
        <h2 id="modules-h" className="h2 mb-2">Surgical modules</h2>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-5">
          {MODULES.map((m) => (
            <Link key={m.id} href={`/reference#mod-${m.id}`} className="module-tile">
              <span className="module-icon"><ModuleIcon module={m.id} className="size-6" /></span>
              <span className="min-w-0"><span className="block font-semibold leading-tight text-ink">{m.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{m.views.length} standard views{m.optionalViews?.length ? ` + ${m.optionalViews.length} extra` : ""}</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="h2 mb-1">Recent sessions</h2>
        {!sessions ? <p className="text-sm text-muted">Loading…</p> : sessions.length === 0 ? <p className="text-sm text-muted">No sessions yet.</p> : (
          <div>
            {sessions.map((session) => (
              <div key={session.id} className="list-row">
                {progress.get(session.id)
                  ? <ProgressRing value={summariseSession(progress.get(session.id)!).completion} size={44} />
                  : <span className="module-icon size-11 shrink-0"><ModuleIcon module={session.module} className="size-6" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-ink">{MODULE_BY_ID[session.module]?.name ?? session.module}</div>
                  <div className="truncate text-xs text-muted">
                    <Link className="link font-mono" href={`/sessions/${session.id}`}>{session.id}</Link>
                    {" · "}
                    <Link className="link font-mono" href={`/subjects/${session.subject_id}`}>{session.subject_id}</Link>
                    {" · "}{timepointLabel(session.timepoint)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="value-pill">{session.image_count}</div>
                  <div className="mt-1 text-[11px] font-medium text-muted">{formatDateTime(session.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
