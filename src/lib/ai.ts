import type { ReportContent } from "@/lib/report";
import { MODULE_BY_ID, VIEW_LABELS } from "@/lib/modules/registry";
import { ASSESSMENT_FIELDS, CASE_HISTORY_FIELDS, describeFields, type InvestigationsData, type NoteData } from "@/lib/clinical";
import type { ModuleId, ViewId } from "@/lib/types";
import { findReferences } from "@/lib/reference/india";

export const SPEECH_MODEL = "@cf/openai/whisper-large-v3-turbo";
export const DRAFT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export const DICTATION_LANGUAGES = [
  { code: "en", label: "English" }, { code: "hi", label: "Hindi" }, { code: "kn", label: "Kannada" }, { code: "te", label: "Telugu" },
] as const;
export type DictationLanguage = (typeof DICTATION_LANGUAGES)[number]["code"];

/** The assessment fields the AI may draft. Diagnosis codes and the final word stay with the clinician. */
export const DRAFT_KEYS = ["interpretation", "provisional_diagnosis", "differential", "plan"] as const;
export type DraftKey = (typeof DRAFT_KEYS)[number];
export type Draft = Record<DraftKey, string>;

/** Clinical vocabulary that helps speech recognition spell terms correctly. */
export const DICTATION_PROMPT =
  "Clinical note for facial plastic surgery and speech-language pathology: rhinoplasty, septoplasty, blepharoplasty, otoplasty, " +
  "nasolabial angle, columella, alar base, dorsum, ptosis, velopharyngeal insufficiency, hypernasality, resonance, dysphagia, " +
  "oedema, ecchymosis, antibiotics, follow-up.";

const SYSTEM = [
  "You help a clinician draft the assessment section of a facial photogrammetry session record.",
  "Write in plain clinical English for a clinician reader. Be cautious: measurements are 2D photographic and descriptive,",
  "z-scores describe difference from a population reference, not abnormality or an aesthetic ideal.",
  "Use only the facts given. Do not invent history, examination findings, test results or numbers.",
  "Say what is missing when it matters. Never state a definitive diagnosis: give a provisional diagnosis and differentials for the clinician to confirm.",
  "The plan lists options to consider, not orders. Do not give drug doses.",
  'Answer with one JSON object only, with string values for exactly these keys: "interpretation", "provisional_diagnosis", "differential", "plan".',
].join(" ");

/** Builds a compact, pseudonymous summary of the session for the model. No names or contact details are stored in the app. */
export function draftMessages(c: ReportContent): { role: "system" | "user"; content: string }[] {
  const mod = MODULE_BY_ID[c.session.module as ModuleId];
  const lines: string[] = [];
  lines.push(`Module: ${mod?.name ?? c.session.module}. Timepoint: ${c.session.timepoint}${c.session.days_from_surgery !== null ? ` (day ${c.session.days_from_surgery})` : ""}.`);
  if (c.session.procedure) lines.push(`Procedure: ${c.session.procedure}.`);
  if (c.session.indication) lines.push(`Indication: ${c.session.indication}.`);
  lines.push(`Age: ${c.subject.age_years ?? "not stated"}. Sex: ${c.subject.sex ?? "not stated"}.`);
  if (c.case_history) {
    const ch = describeFields(CASE_HISTORY_FIELDS, c.case_history.data);
    if (ch.length) lines.push("Case history:", ...ch.map((x) => `- ${x.label}: ${x.value}`));
  }
  const findings = c.findings.map((f) => `- ${mod?.findings.find((d) => d.key === f.key)?.label ?? f.key}: ${f.value}`);
  if (findings.length) lines.push("Clinician findings:", ...findings);
  const ms: string[] = [];
  for (const img of c.images) for (const m of img.results) {
    if (m.value === null) continue;
    const r = findReferences(m.id, c.subject.sex === "M" || c.subject.sex === "F" ? c.subject.sex : undefined).find((x) => x.unit === m.unit && x.mean !== undefined && x.sd);
    const ref = r ? `, z ${((m.value - r.mean!) / r.sd!).toFixed(1)} vs ${r.population}` : "";
    ms.push(`- ${VIEW_LABELS[img.view as ViewId] ?? img.view}: ${m.name}${m.side !== "midline" && m.side !== "bilateral" ? ` (${m.side})` : ""} = ${m.value.toFixed(m.unit === "ratio" ? 3 : 1)} ${m.unit}${ref}${m.confidence < 0.6 ? " (low landmark confidence)" : ""}`);
  }
  if (ms.length) lines.push("Photographic measurements:", ...ms.slice(0, 60));
  const inv = Object.entries((c.investigations?.data ?? {}) as InvestigationsData).filter(([, e]) => e.status !== "Not needed");
  if (inv.length) lines.push("Investigations:", ...inv.map(([n, e]) => `- ${n.replace(/^Other: /, "")}: ${e.status}${e.result ? `, result: ${e.result}` : ""}`));
  const notes = c.notes.map((n) => (n.data as unknown as NoteData).text).filter(Boolean).join("\n---\n");
  if (notes) lines.push("Clinical notes (may include text read from uploaded records):", notes.slice(0, 6000));
  const existing = describeFields(ASSESSMENT_FIELDS.filter((f) => f.key !== "ai_assisted"), c.assessment?.data ?? {});
  if (existing.length) lines.push("The clinician's current assessment text (improve, do not contradict without saying why):", ...existing.map((x) => `- ${x.label}: ${x.value}`));
  return [{ role: "system", content: SYSTEM }, { role: "user", content: lines.join("\n") }];
}

/** Reads the model's answer. Accepts a JSON object, or JSON inside a code fence or surrounding text. */
export function parseDraft(raw: unknown): Draft {
  let obj: unknown = raw;
  if (typeof raw === "string") {
    const t = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    const start = t.indexOf("{"), end = t.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("The AI did not return a draft. Please try again.");
    obj = JSON.parse(t.slice(start, end + 1));
  }
  if (!obj || typeof obj !== "object") throw new Error("The AI did not return a draft. Please try again.");
  const o = obj as Record<string, unknown>;
  const text = (v: unknown) => (Array.isArray(v) ? v.map(String).join("\n") : typeof v === "string" ? v : v == null ? "" : String(v)).trim().slice(0, 4000);
  const d = Object.fromEntries(DRAFT_KEYS.map((k) => [k, text(o[k])])) as Draft;
  if (!DRAFT_KEYS.some((k) => d[k])) throw new Error("The AI draft was empty. Please try again.");
  return d;
}

/** Share of words kept between the AI draft and the clinician's final text (0 = rewritten, 1 = unchanged). */
export function wordOverlap(a: string, b: string): number | null {
  const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  const A = words(a), B = words(b);
  if (!A.size && !B.size) return null;
  let both = 0; for (const w of A) if (B.has(w)) both++;
  return both / (A.size + B.size - both);
}

/** Workers AI daily allowance messages, in plain words. */
export function aiErrorMessage(err: unknown): { status: number; message: string } {
  const s = String((err as Error)?.message ?? err);
  if (/neuron|quota|limit|429|capacity|exceeded/i.test(s)) return { status: 429, message: "Today's free AI allowance is used up. It resets at 5:30 am India time. You can type in the meantime." };
  return { status: 502, message: "The AI service did not respond. Please try again, or type instead." };
}
