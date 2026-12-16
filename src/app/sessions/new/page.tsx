"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ModuleSlabs from "@/components/ModuleSlabs";
import { api } from "@/lib/client/api";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import type { ModuleId } from "@/lib/types";

const TIMEPOINTS = [
  ["pre", "Preoperative"], ["pod1", "POD 1"], ["pod3", "POD 3"], ["pod7", "POD 7"], ["pod14", "POD 14"],
  ["m1", "1 month"], ["m3", "3 months"], ["m6", "6 months"], ["m12", "12 months"],
] as const;

function NewSession() {
  const router = useRouter();
  const params = useSearchParams();
  const [subjects, setSubjects] = useState<{ id: string }[] | null>(null);
  const [subject, setSubject] = useState(params.get("subject") ?? "");
  const [module, setModule] = useState<ModuleId | null>(null);
  const [tp, setTp] = useState("pre");
  const [extra, setExtra] = useState({ days_from_surgery: "", procedure: "", indication: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { let a = true; api<{ id: string }[]>("/api/subjects").then((s) => a && setSubjects(s)).catch((e) => a && setErr(e.message)); return () => { a = false; }; }, []);

  async function start() {
    setErr("");
    if (!subject) return setErr("Choose a subject first.");
    if (!module) return setErr("Choose a surgery module.");
    setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { subject_id: subject, module, timepoint: tp, procedure: extra.procedure, indication: extra.indication, days_from_surgery: extra.days_from_surgery === "" ? undefined : Number(extra.days_from_surgery) } });
      router.push(`/sessions/${r.id}/capture/${MODULE_BY_ID[module].views[0]}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="space-y-6 pb-28">
      <div><h1 className="h1">New session</h1><p className="text-sm text-[var(--text-muted)]">Choose the subject, the surgery module and the timepoint. Capture starts with the first required view.</p></div>

      <section className="card grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label className="label" htmlFor="subj">Subject (pseudonymous ID)</label>
          <div className="flex gap-2">
            <select id="subj" className="input num" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">{subjects ? "Select…" : "Loading…"}</option>
              {subjects?.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
            </select>
            <Link href="/subjects/new?then=session" className="btn-secondary whitespace-nowrap">Register new</Link>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="tp">Timepoint</label>
          <select id="tp" className="input" value={tp} onChange={(e) => setTp(e.target.value)}>{TIMEPOINTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div>
          <label className="label" htmlFor="days">Days from surgery</label>
          <input id="days" className="input num" type="number" inputMode="numeric" value={extra.days_from_surgery} onChange={(e) => setExtra({ ...extra, days_from_surgery: e.target.value })} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="h2">Surgery module</h2>
        <ModuleSlabs value={module} onChange={setModule} />
        {module && <p className="text-sm text-[var(--text-muted)]">Required views: {MODULE_BY_ID[module].views.map((v) => VIEW_LABELS[v]).join(" · ")}</p>}
      </section>

      <section className="card grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="proc">Procedure (optional)</label><input id="proc" className="input" value={extra.procedure} onChange={(e) => setExtra({ ...extra, procedure: e.target.value })} /></div>
        <div><label className="label" htmlFor="ind">Indication (optional)</label><input id="ind" className="input" value={extra.indication} onChange={(e) => setExtra({ ...extra, indication: e.target.value })} /></div>
      </section>

      <div className="no-print fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="glass mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm text-[var(--danger)]" role="alert">{err}</span>
          <button className="btn-primary min-w-48" onClick={start} disabled={busy}>{busy ? "Starting…" : "Start capture"}</button>
        </div>
      </div>
    </div>
  );
}

export default function Page() { return <Suspense><NewSession /></Suspense>; }
