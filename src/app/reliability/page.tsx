"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { IconTile, PageHero } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { MODULES, MODULE_BY_ID, VIEW_LABELS, moduleViews } from "@/lib/modules/registry";
import type { ModuleId, ViewId } from "@/lib/types";

interface Study { id: string; name: string; module: ModuleId; view: ViewId; min_gap_days: number; created_at: string; items: number; raters: number; ratings: number }

export default function ReliabilityList() {
  const [rows, setRows] = useState<Study[] | null>(null);
  const [name, setName] = useState("");
  const [moduleId, setModuleId] = useState<ModuleId>("rhinoplasty");
  const [view, setView] = useState<ViewId>("frontal");
  const [gap, setGap] = useState("14");
  const [msg, setMsg] = useState("");
  const load = () => api<Study[]>("/api/reliability").then(setRows).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  const views = MODULE_BY_ID[moduleId] ? moduleViews(MODULE_BY_ID[moduleId]) : [];

  async function create(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try {
      const r = await api<{ id: string }>("/api/reliability", { method: "POST", json: { name, module: moduleId, view, min_gap_days: Number(gap) } });
      window.location.href = `/reliability/${r.id}`;
    } catch (err) { setMsg((err as Error).message); }
  }

  return (
    <div className="space-y-4">
      <PageHero title="Reliability studies" subtitle="Blinded repeat landmark placement: several raters on the same photos (inter-rater) and the same rater again after a gap (intra-rater). Results as ICC with 95% CI and Bland–Altman limits of agreement." />
      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_120px_auto] lg:items-end">
        <label className="block sm:col-span-2 lg:col-span-1"><span className="label">New study name</span><input className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Frontal nasal landmarks, pilot" /></label>
        <label className="block"><span className="label">Module</span>
          <select className="input" value={moduleId} onChange={(e) => { const m = e.target.value as ModuleId; setModuleId(m); setView(moduleViews(MODULE_BY_ID[m])[0]); }}>
            {MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="block"><span className="label">View</span>
          <select className="input" value={view} onChange={(e) => setView(e.target.value as ViewId)}>{views.map((v) => <option key={v} value={v}>{VIEW_LABELS[v]}</option>)}</select></label>
        <label className="block"><span className="label">Repeat gap (days)</span><input className="input" type="number" min={1} max={365} value={gap} onChange={(e) => setGap(e.target.value)} /></label>
        <button className="btn-primary h-[42px]">Create study</button>
      </form>
      {msg && <p className="text-sm text-red-700">{msg}</p>}
      <div className="card">
        {!rows ? <p className="text-sm text-muted">Loading…</p> : rows.length === 0 ? <p className="text-sm text-muted">No studies yet.</p> : rows.map((s) => (
          <div key={s.id} className="list-row">
            <IconTile icon={ClipboardCheck} tone="violet" />
            <div className="min-w-0 flex-1">
              <Link href={`/reliability/${s.id}`} className="link font-semibold">{s.name}</Link>
              <p className="text-xs text-muted">{MODULE_BY_ID[s.module]?.name} · {VIEW_LABELS[s.view]} · repeat after {s.min_gap_days} days · created {formatDate(s.created_at)}</p>
            </div>
            <span className="value-pill">{s.items} photos · {s.raters} raters</span>
          </div>
        ))}
      </div>
    </div>
  );
}
