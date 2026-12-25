import type { MeasurementResult } from "@/lib/types";
import type { AppSettings } from "@/lib/settings";

/** What the clinician confirms when signing. Stored verbatim with every sign-off. */
export const SIGN_STATEMENT =
  "I have reviewed this report, including any AI-drafted text, and it reflects my own clinical judgement.";

export interface RecordOut<T = Record<string, unknown>> { id: string; data: T; created_by: string; created_at: string }

export interface ReportContent {
  session: { id: string; subject_id: string; module: string; timepoint: string; days_from_surgery: number | null; procedure: string | null; indication: string | null; created_at: string };
  subject: { id: string; age_years: number | null; sex: string | null; consent_photography: number; consent_research: number; consent_publication: number };
  images: { id: string; view: string; captured_at: string; quality_passed: number; override_reason: string | null; source?: "upload" | "import"; measurement_set_id: string | null; results: MeasurementResult[] }[];
  findings: { key: string; value: string | null; entered_by: string; created_at: string }[];
  case_history: RecordOut | null;
  investigations: RecordOut | null;
  assessment: RecordOut | null;
  recommendations: RecordOut | null;
  notes: RecordOut[];
  counselling: { id: string; kind: string; version: number; title: string; notes: string | null; follow_up_on: string | null }[];
}

export interface Signoff {
  id: string; signer_email: string; signer_name: string; signer_role: string; designation: string | null;
  registration_no: string | null; statement: string; signed_at: string; report_hash: string;
  revoked_at: string | null; revoked_reason: string | null; signature_png: string | null;
  /** True when the report has changed since this signature was given. */
  changed: boolean;
}

export interface SessionReport {
  content: ReportContent;
  hash: string;
  signoffs: Signoff[];
  settings: AppSettings;
  generated_at: string;
  generated_by: string;
}

/** JSON with object keys sorted, so the same content always gives the same hash. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(",")}}`;
}

/** Short form of a report hash for display: first 12 hex characters in groups of four. */
export const shortHash = (h: string) => h.slice(0, 12).replace(/(.{4})(?!$)/g, "$1 ");
