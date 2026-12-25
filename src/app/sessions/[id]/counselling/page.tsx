"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatDate } from "@/lib/dates";
import { COUNSELLING_NOTICE, SIMULATION_WATERMARK } from "@/lib/legal";
import { clinicTitle, type AppSettings } from "@/lib/settings";
import PhotoImg from "@/components/PhotoImg";

interface Rec { id: string; kind: string; version: number; title: string; notes: string | null; follow_up_on: string | null; include_in_report: number; preview_key: string | null }
interface Sess { session: { id: string; subject_id: string; procedure: string | null; timepoint: string }; images: { id: string; view: string }[] }

export default function CounsellingSheet() {
  const { id } = useParams<{ id: string }>();
  const [sess, setSess] = useState<Sess | null>(null);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  useEffect(() => {
    api<Sess>(`/api/sessions/${id}`).then(setSess).catch(() => {});
    api<Rec[]>(`/api/counselling?session=${id}`).then(setRecs).catch(() => {});
    api<AppSettings>("/api/settings").then(setSettings).catch(() => {});
  }, [id]);
  if (!sess || !settings) return <p className="text-muted">Preparing the counselling sheet…</p>;
  const fronts = sess.images.filter((i) => i.view === "frontal" || i.view === "frontal_smile").slice(0, 2);
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap gap-2">
        <Link href={`/sessions/${id}`} className="btn-secondary">Back to session</Link>
        <button type="button" className="btn-accent" onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Print counselling sheet</button>
      </div>
      <article className="report-sheet mx-auto max-w-3xl space-y-4 p-6">
        <header className="flex items-start gap-3 border-b border-line pb-3">
          {settings.clinic_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.clinic_logo} alt="" className="h-12 w-12 object-contain" />
          ) : null}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">{clinicTitle(settings)}</p>
            <h1 className="text-xl font-bold">Patient counselling sheet</h1>
            <p className="text-sm text-muted">Coded patient ID <b className="font-mono text-ink">{sess.session.subject_id}</b> · {sess.session.timepoint}{sess.session.procedure ? ` · ${sess.session.procedure}` : ""}</p>
            {settings.lead_clinician && <p className="text-xs text-muted">Lead clinician: {settings.lead_clinician}</p>}
            {settings.clinic_contact && <p className="text-xs text-muted">{settings.clinic_contact}</p>}
          </div>
        </header>
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b>{SIMULATION_WATERMARK}.</b> {COUNSELLING_NOTICE}</p>
        {fronts.length > 0 && (
          <section>
            <h2 className="h2 mb-2">Before photographs</h2>
            <div className="grid grid-cols-2 gap-3">{fronts.map((i) => <PhotoImg key={i.id} id={i.id} alt={i.view} className="w-full rounded-xl" />)}</div>
          </section>
        )}
        <section>
          <h2 className="h2 mb-2">Planned simulation summary</h2>
          {recs.length === 0 ? <p className="text-sm text-muted">No counselling records saved yet.</p> : recs.map((r) => (
            <div key={r.id} className="mb-3 rounded-xl border border-line p-3 text-sm">
              <p className="font-semibold">{r.title} · v{r.version}</p>
              {r.preview_key && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/counselling/${r.id}/file`} alt="" className="mt-2 max-h-56 rounded-lg" />
              )}
              {r.notes && <p className="mt-2 whitespace-pre-wrap">{r.notes}</p>}
              {r.follow_up_on && <p className="mt-1 text-xs">Follow-up: {formatDate(r.follow_up_on)}</p>}
            </div>
          ))}
        </section>
        <footer className="border-t border-line pt-3 text-xs text-muted">
          {settings.report_footer || "This sheet is a visual counselling aid. It is not a surgical prediction or a diagnostic report."}
        </footer>
      </article>
    </div>
  );
}
