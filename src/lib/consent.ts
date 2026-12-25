/** Separate photo consents. Clinical care is required to photograph at all; teaching, publication and research are optional. */
export type ConsentScope = "clinical" | "teaching" | "publication" | "research";
export type ConsentStatus = "given" | "declined" | "withdrawn";

export const CONSENT_SCOPES: { id: ConsentScope; label: string; help: string }[] = [
  { id: "clinical", label: "Clinical care", help: "Photographs for the patient's own records, planning and follow-up. Needed before any photo is taken." },
  { id: "teaching", label: "Teaching", help: "Showing photographs to students and colleagues in teaching sessions, with identifiers removed." },
  { id: "publication", label: "Publication", help: "Printing photographs in journals, books, posters or online. Eyes are masked and identifiers removed on export." },
  { id: "research", label: "Research", help: "Use of de-identified measurements and questionnaire scores in a study dataset. Photographs are not included in the CSV export." },
];

export const STATUS_LABEL: Record<ConsentStatus, string> = { given: "Given", declined: "Not given", withdrawn: "Withdrawn" };

export interface ConsentEntry { id: string; scope: ConsentScope; status: ConsentStatus; signed_on: string | null; form_ref: string | null; note: string | null; recorded_by: string; recorded_at: string }
export interface ConsentNow { scope: ConsentScope; status: ConsentStatus; entry: ConsentEntry | null }

export function isScope(x: unknown): x is ConsentScope { return x === "clinical" || x === "teaching" || x === "publication" || x === "research"; }
export function isStatus(x: unknown): x is ConsentStatus { return x === "given" || x === "declined" || x === "withdrawn"; }

/**
 * Current consent per scope: the latest recorded entry, or, for subjects registered before consent history
 * existed, the yes/no recorded at registration (teaching was not asked then, so it counts as not given).
 */
export function currentConsent(history: ConsentEntry[], legacy: { consent_photography?: number; consent_publication?: number; consent_research?: number }): Record<ConsentScope, ConsentNow> {
  const out = {} as Record<ConsentScope, ConsentNow>;
  for (const s of CONSENT_SCOPES) {
    const last = [...history].filter((h) => h.scope === s.id).sort((a, b) => a.recorded_at.localeCompare(b.recorded_at) || a.id.localeCompare(b.id)).pop() ?? null;
    const fallback: ConsentStatus = s.id === "clinical" ? (legacy.consent_photography ? "given" : "declined")
      : s.id === "publication" ? (legacy.consent_publication ? "given" : "declined")
      : s.id === "research" ? (legacy.consent_research ? "given" : "declined") : "declined";
    out[s.id] = { scope: s.id, status: last?.status ?? fallback, entry: last };
  }
  return out;
}

export function needsGuardian(ageYears: number | null | undefined): boolean {
  return ageYears !== null && ageYears !== undefined && ageYears < 18;
}
