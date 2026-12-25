"use client";

import type { ReactNode } from "react";
import { FaceMetricsMark } from "@/components/graphics";
import { TEAM_LINE } from "@/lib/team";
import type { AppSettings } from "@/lib/settings";

/** Letterhead used on every printable report. */
export function ReportHeader({ title, subtitle, settings, right }: { title: string; subtitle?: ReactNode; settings: AppSettings; right?: ReactNode }) {
  return (
    <header className="report-head">
      <div className="flex items-start gap-3">
        <FaceMetricsMark size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand">{settings.clinic_name || settings.institution || "FaceMetrics Clinical"}</p>
          {settings.clinic_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.clinic_logo} alt="" className="mt-1 h-10 object-contain" />
          ) : null}
          {settings.lead_clinician ? <p className="text-xs text-muted">{settings.lead_clinician}</p> : null}
          <h1 className="text-xl font-bold leading-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
      <UseBanner settings={settings} />
    </header>
  );
}

/** Says plainly whether this is research (validation) use or clinic use. */
export function UseBanner({ settings }: { settings: AppSettings }) {
  return settings.mode === "research" ? (
    <p className="report-banner">
      <b>Research use, for clinical validation.</b> Not for diagnosis or treatment decisions on its own.
      {settings.ethics_ref ? <> Ethics approval: <b>{settings.ethics_ref}</b>.</> : null}
    </p>
  ) : (
    <p className="report-banner is-clinic">
      <b>Clinical use.</b> Measurements are descriptive and are interpreted by the signing clinician.
      {settings.ethics_ref ? <> Ethics approval: {settings.ethics_ref}.</> : null}
    </p>
  );
}

export function ReportSection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="report-section" id={id}>
      <h2 className="report-h2">{title}</h2>
      {children}
    </section>
  );
}

export function FactList({ items, empty = "Not recorded." }: { items: { label: string; value: ReactNode }[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <dl className="report-facts">
      {items.map((x) => (
        <div key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></div>
      ))}
    </dl>
  );
}

export function ReportFooter({ generated, footer }: { generated: string; footer?: string }) {
  return (
    <footer className="report-foot">
      <p>{footer || "Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images. Subjects are identified by pseudonym only."}</p>
      <p className="mt-1">{generated}</p>
      <p className="mt-1 font-semibold text-brand-deep">{TEAM_LINE}</p>
    </footer>
  );
}
