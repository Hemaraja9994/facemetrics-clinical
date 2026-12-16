import { AlertTriangle, Check } from "lucide-react";
import type { QualityReport } from "@/lib/types";

/** Quality score bar and the list of photo checks, shared by live capture and photo upload. */
export function QualityMeter({ report }: { report: QualityReport }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-muted"><span>Quality</span><span>{report.score}%</span></div>
      <div className="meter" aria-hidden><span style={{ width: `${Math.max(0, Math.min(100, report.score))}%` }} /></div>
    </div>
  );
}

export function QualityChecklist({ report }: { report: QualityReport | null }) {
  return (
    <ul className="text-sm">
      {(report?.checks ?? []).map((c) => (
        <li key={c.id} className="list-row items-start">
          <span className={`icon-tile ${c.passed ? "icon-green" : c.severity === "required" ? "icon-red" : "icon-amber"}`} aria-hidden>
            {c.passed ? <Check className="size-4" /> : <AlertTriangle className="size-4" />}
          </span>
          <span className="flex-1">
            {c.label}
            {c.value !== undefined && <span className="ml-1 text-muted">({c.value}{c.target ? `; target ${c.target}` : ""})</span>}
            {!c.passed && c.hint && <span className="block text-ink">{c.hint}</span>}
            {c.passed && c.severity === "advisory" && c.hint && <span className="block text-muted">{c.hint}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
