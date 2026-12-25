"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, ClipboardPen, Signature } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatDate, formatDateTime } from "@/lib/dates";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";
import { StatTile } from "@/components/ui";

interface FollowUp { subject_id: string; session_id: string | null; due: string; module: string | null; source: string; overdue: boolean }
interface SessionItem { session_id: string; subject_id: string; module: string; timepoint: string }
interface Dash {
  today: string; follow_ups: FollowUp[]; unsigned: SessionItem[]; unassessed: SessionItem[];
  modules: { module: string; n: number }[]; activity: { at: string; actor: string; action: string; entity_type: string; entity_id: string }[];
}

const modName = (m: string | null) => (m ? MODULE_BY_ID[m as ModuleId]?.name ?? m : "");
const ACTION: Record<string, string> = {
  signoff: "signed a report", record_assessment: "saved an assessment", record_case_history: "saved a case history", record_monitoring: "added a follow-up review",
  record_note: "added a note", record_investigations: "saved investigations", record_recommendations: "saved recommendations", upload_attachment: "uploaded a record",
  ai_draft: "drafted with AI", dictation: "dictated", view_report: "opened a report", export_json: "exported data", login: "signed in",
};

/** Dashboard: what needs attention today, sessions by module, and (for admins) recent activity. */
export default function DashboardPanels() {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => { api<Dash>("/api/dashboard").then(setD).catch(() => {}); }, []);
  if (!d) return null;
  const overdue = d.follow_ups.filter((f) => f.overdue).length;
  const max = Math.max(1, ...d.modules.map((m) => m.n));
  return (
    <>
      <section aria-labelledby="attn-h" className="space-y-3">
        <h2 id="attn-h" className="h2">Needs attention</h2>
        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
          <StatTile tone="orange" icon={CalendarClock} label={overdue ? `Follow-ups · ${overdue} overdue` : "Follow-ups in 14 days"} value={String(d.follow_ups.length)} />
          <StatTile tone="violet" icon={Signature} label="Reports to sign" value={String(d.unsigned.length)} />
          <StatTile tone="blue" icon={ClipboardPen} label="To assess" value={String(d.unassessed.length)} />
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <AttnList title="Follow-ups" empty="No follow-ups due in the next 14 days." items={d.follow_ups.slice(0, 6).map((f) => ({
            key: `${f.subject_id}-${f.session_id}-${f.due}`, href: f.session_id ? `/sessions/${f.session_id}` : `/subjects/${f.subject_id}/tracking`,
            main: f.subject_id, sub: `${f.source}${f.module ? ` · ${modName(f.module)}` : ""}`,
            tag: f.overdue ? `Overdue · ${formatDate(f.due)}` : formatDate(f.due), urgent: f.overdue,
          }))} />
          <AttnList title="Reports to sign" empty="Every assessed session is signed." items={d.unsigned.map((s) => ({
            key: s.session_id, href: `/sessions/${s.session_id}/report#signoff`, main: s.subject_id, sub: `${modName(s.module)} · ${s.timepoint}`, tag: "Sign",
          }))} />
          <AttnList title="Sessions to assess" empty="No photographed sessions are waiting." items={d.unassessed.map((s) => ({
            key: s.session_id, href: `/sessions/${s.session_id}#assessment`, main: s.subject_id, sub: `${modName(s.module)} · ${s.timepoint}`, tag: "Assess",
          }))} />
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="card" aria-labelledby="mods-h">
          <h2 id="mods-h" className="h2 mb-3">Sessions by module</h2>
          {d.modules.length === 0 ? <p className="text-sm text-muted">No sessions yet.</p> : (
            <ul className="space-y-2.5">
              {d.modules.map((m) => (
                <li key={m.module} className="grid grid-cols-[minmax(0,7.5rem)_1fr_2.5rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,9rem)_1fr_2.5rem] sm:gap-3">
                  <span className="truncate text-ink">{modName(m.module)}</span>
                  <span className="bar-track" aria-hidden><span className="bar-fill" style={{ width: `${(m.n / max) * 100}%` }} /></span>
                  <span className="text-right font-semibold tabular-nums text-ink">{m.n}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {d.activity.length > 0 && (
          <section className="card" aria-labelledby="act-h">
            <h2 id="act-h" className="h2 mb-2">Recent activity</h2>
            <ul className="divide-y divide-line text-sm">
              {d.activity.map((a, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate text-ink"><b className="font-semibold">{a.actor.split("@")[0]}</b> {ACTION[a.action] ?? a.action.replace(/_/g, " ")} <span className="font-mono text-xs text-muted">{a.entity_id}</span></span>
                  <span className="shrink-0 text-[11px] text-muted">{formatDateTime(a.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function AttnList({ title, empty, items }: { title: string; empty: string; items: { key: string; href: string; main: string; sub: string; tag: string; urgent?: boolean }[] }) {
  return (
    <div className="card">
      <h3 className="mb-1 text-sm font-semibold text-ink">{title}</h3>
      {items.length === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ul>
          {items.map((x) => (
            <li key={x.key}>
              <Link href={x.href} className="attn-row">
                <span className="min-w-0 flex-1"><span className="block truncate font-mono text-sm font-semibold text-ink">{x.main}</span><span className="block truncate text-xs text-muted">{x.sub}</span></span>
                <span className={x.urgent ? "attn-tag is-urgent" : "attn-tag"}>{x.tag}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
