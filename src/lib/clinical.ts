/**
 * Structured clinical records kept alongside the photographs.
 * The app suggests nothing by itself: every recommendation is a box the clinician ticks.
 * The same definitions drive the forms, server-side validation and the PDF reports.
 */
import type { ModuleId } from "./types";

export type FieldType = "text" | "longtext" | "select" | "checks" | "boolean" | "date" | "scale";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  /** scale fields */
  min?: number;
  max?: number;
  hint?: string;
}

export type RecordKind = "case_history" | "investigations" | "assessment" | "recommendations" | "monitoring" | "note";
export const RECORD_KINDS: RecordKind[] = ["case_history", "investigations", "assessment", "recommendations", "monitoring", "note"];

export const KIND_LABELS: Record<RecordKind, string> = {
  case_history: "Case history",
  investigations: "Investigations",
  assessment: "Assessment and diagnosis",
  recommendations: "Recommendations",
  monitoring: "Follow-up monitoring",
  note: "Clinical note",
};

/** Subject-level records belong to the person; session-level ones to one visit. */
export const KIND_SCOPE: Record<RecordKind, "subject" | "session"> = {
  case_history: "subject",
  monitoring: "subject",
  investigations: "session",
  assessment: "session",
  recommendations: "session",
  note: "session",
};

export const CASE_HISTORY_FIELDS: FieldDef[] = [
  { key: "chief_complaint", label: "Chief complaint", type: "longtext" },
  { key: "duration", label: "Duration", type: "text", hint: "e.g. 2 years" },
  { key: "aesthetic_concerns", label: "Aesthetic concerns (patient's words)", type: "longtext" },
  {
    key: "functional_concerns", label: "Functional concerns", type: "checks",
    options: ["Nasal obstruction", "Mouth breathing", "Snoring", "Visual field obstruction", "Dry or watery eyes", "Hearing difficulty", "Speech or resonance change", "Swallowing difficulty", "Lip competence or drooling", "Facial weakness"],
  },
  { key: "previous_surgery", label: "Previous surgery or procedures (incl. fillers, botulinum toxin)", type: "longtext" },
  { key: "trauma", label: "Facial trauma", type: "text" },
  {
    key: "medical_conditions", label: "Medical conditions", type: "checks",
    options: ["Hypertension", "Diabetes mellitus", "Bleeding or clotting disorder", "Keloid or hypertrophic scarring", "Thyroid disorder", "Cardiac disease", "Asthma or COPD", "Autoimmune or connective tissue disease", "Allergic rhinitis", "Epilepsy"],
  },
  { key: "other_conditions", label: "Other conditions", type: "text" },
  { key: "medications", label: "Current medications", type: "longtext" },
  { key: "antithrombotics", label: "Takes anticoagulant, antiplatelet or herbal blood thinners", type: "boolean" },
  { key: "allergies", label: "Allergies (drugs, latex, dressings)", type: "text" },
  { key: "smoking", label: "Tobacco use", type: "select", options: ["Never", "Former", "Current – smoking", "Current – smokeless"] },
  { key: "alcohol", label: "Alcohol", type: "select", options: ["None", "Occasional", "Regular"] },
  { key: "family_history", label: "Relevant family history", type: "text" },
  { key: "expectations", label: "Patient expectations and goals", type: "longtext" },
  { key: "body_image_concern", label: "Clinician notes a body-image concern needing further assessment", type: "boolean" },
];

/** Clinician's assessment. An AI draft may fill it, but a clinician edits and saves it. */
export const ASSESSMENT_FIELDS: FieldDef[] = [
  { key: "interpretation", label: "Clinical interpretation", type: "longtext" },
  { key: "provisional_diagnosis", label: "Provisional diagnosis", type: "longtext" },
  { key: "differential", label: "Differential diagnoses", type: "longtext" },
  { key: "clinical_diagnosis", label: "Clinical (final) diagnosis", type: "longtext" },
  { key: "icd10", label: "ICD-10 code(s)", type: "text", hint: "e.g. M95.0, J34.2" },
  { key: "plan", label: "Plan / course of action", type: "longtext" },
  { key: "ai_assisted", label: "Drafted with AI assistance and reviewed by the clinician", type: "boolean" },
];

export const INVESTIGATION_STATUSES = ["Not needed", "Advised", "Done"] as const;
export type InvestigationStatus = (typeof INVESTIGATION_STATUSES)[number];

const INVESTIGATIONS_COMMON = [
  "Complete blood count", "Coagulation profile (PT/INR, aPTT)", "Blood glucose / HbA1c", "Renal function", "Liver function",
  "Viral serology (HIV, HBsAg, HCV)", "Thyroid function", "ECG", "Chest X-ray", "Urine pregnancy test",
];
const INVESTIGATIONS_BY_MODULE: Record<ModuleId, string[]> = {
  rhinoplasty: ["Diagnostic nasal endoscopy", "CT paranasal sinuses", "Acoustic rhinometry / rhinomanometry", "Peak nasal inspiratory flow"],
  blepharoplasty_brow: ["Visual acuity", "Visual field (taped and untaped)", "Schirmer test / tear break-up time", "Margin–reflex distances (MRD1/MRD2)"],
  face_neck_lift: ["Facial nerve function grading", "Neck ultrasound (if indicated)"],
  otoplasty: ["Pure-tone audiometry", "Tympanometry", "Otoscopy"],
  lip: ["Oral examination / dental review", "Speech and oral-motor assessment", "Filler history and allergy review"],
};

export function investigationList(module?: ModuleId | null): string[] {
  return [...(module ? INVESTIGATIONS_BY_MODULE[module] ?? [] : []), ...INVESTIGATIONS_COMMON];
}

export interface InvestigationEntry { status: InvestigationStatus; date?: string; result?: string }
export type InvestigationsData = Record<string, InvestigationEntry>;

const RECOMMENDATIONS_COMMON = [
  "Proceed with planned procedure", "Defer surgery – further evaluation needed", "Medication review before surgery",
  "Stop antithrombotics as advised by physician", "Tobacco cessation counselling", "Scar care and silicone advice",
  "Sun protection advice", "Swelling care: head elevation and cold compresses", "Psychological or counselling referral",
  "Photographic documentation at next visit", "Review at next follow-up",
];
const RECOMMENDATIONS_BY_MODULE: Record<ModuleId, string[]> = {
  rhinoplasty: ["ENT airway assessment", "Septoplasty / turbinate procedure to be considered", "Nasal saline irrigation", "Resonance (voice) assessment by SLP", "Avoid spectacles on nasal bridge for advised period"],
  blepharoplasty_brow: ["Ophthalmology review", "Lubricating eye drops", "Ptosis correction to be considered"],
  face_neck_lift: ["Facial nerve monitoring at follow-up", "Compression garment as advised", "Lymphatic drainage / massage as advised"],
  otoplasty: ["Audiology assessment", "Protective headband as advised", "Avoid contact sports for advised period"],
  lip: ["Speech and oral-motor review by SLP", "Dental or orthodontic opinion", "Avoid hot drinks and pressure on lips as advised"],
};

export function recommendationList(module?: ModuleId | null): string[] {
  return [...(module ? RECOMMENDATIONS_BY_MODULE[module] ?? [] : []), ...RECOMMENDATIONS_COMMON];
}

export interface RecommendationsData { selected: string[]; other?: string; follow_up_date?: string; remarks?: string }

export const MONITORING_FIELDS: FieldDef[] = [
  { key: "date", label: "Review date", type: "date" },
  { key: "pain", label: "Pain", type: "scale", min: 0, max: 10, hint: "0 none – 10 worst" },
  { key: "swelling", label: "Swelling", type: "scale", min: 0, max: 4, hint: "0 none – 4 severe" },
  { key: "bruising", label: "Bruising", type: "scale", min: 0, max: 4, hint: "0 none – 4 severe" },
  { key: "satisfaction", label: "Patient satisfaction", type: "scale", min: 0, max: 10, hint: "0 not at all – 10 completely" },
  {
    key: "complications", label: "Complications observed", type: "checks",
    options: ["Infection", "Haematoma", "Wound dehiscence", "Asymmetry", "Breathing difficulty", "Numbness", "Visible scarring", "Contour irregularity", "Dry eye / lagophthalmos"],
  },
  { key: "notes", label: "Notes", type: "longtext" },
  { key: "next_review", label: "Next review", type: "date" },
];

export const MONITORING_SCALES = MONITORING_FIELDS.filter((f) => f.type === "scale");

export interface NoteData { text: string; source?: { attachment_id: string; name: string } }

type Data = Record<string, unknown>;

const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Keeps only known fields with values of the right type. Throws Error with a readable message. */
export function cleanFields(fields: FieldDef[], input: unknown): Data {
  if (!input || typeof input !== "object") throw new Error("Expected an object");
  const src = input as Data;
  const out: Data = {};
  for (const f of fields) {
    const v = src[f.key];
    if (v === undefined || v === null || v === "") continue;
    switch (f.type) {
      case "text": case "longtext": {
        if (typeof v !== "string") throw new Error(`${f.label}: expected text`);
        const max = f.type === "text" ? 500 : 5000;
        if (v.length > max) throw new Error(`${f.label}: too long`);
        if (v.trim()) out[f.key] = v.trim();
        break;
      }
      case "select":
        if (typeof v !== "string" || !f.options?.includes(v)) throw new Error(`${f.label}: unknown option`);
        out[f.key] = v;
        break;
      case "checks": {
        if (!Array.isArray(v)) throw new Error(`${f.label}: expected a list`);
        const picked = f.options!.filter((o) => v.includes(o));
        if (picked.length) out[f.key] = picked;
        break;
      }
      case "boolean":
        if (typeof v !== "boolean") throw new Error(`${f.label}: expected yes or no`);
        out[f.key] = v;
        break;
      case "date":
        if (!isDate(v)) throw new Error(`${f.label}: expected a date`);
        out[f.key] = v;
        break;
      case "scale": {
        const n = Number(v);
        if (!Number.isInteger(n) || n < (f.min ?? 0) || n > (f.max ?? 10)) throw new Error(`${f.label}: must be ${f.min}–${f.max}`);
        out[f.key] = n;
        break;
      }
    }
  }
  return out;
}

export function cleanRecord(kind: RecordKind, input: unknown, module?: ModuleId | null): Data {
  switch (kind) {
    case "case_history":
      return cleanFields(CASE_HISTORY_FIELDS, input);
    case "assessment":
      return cleanFields(ASSESSMENT_FIELDS, input);
    case "monitoring": {
      const d = cleanFields(MONITORING_FIELDS, input);
      if (!d.date) throw new Error("Review date is required");
      return d;
    }
    case "investigations": {
      if (!input || typeof input !== "object") throw new Error("Expected an object");
      const allowed = new Set(investigationList(module));
      const out: InvestigationsData = {};
      for (const [name, raw] of Object.entries(input as Data)) {
        const custom = name.startsWith("Other: ");
        if (!allowed.has(name) && !(custom && name.length <= 120)) continue;
        const e = raw as Partial<InvestigationEntry>;
        if (!e || !INVESTIGATION_STATUSES.includes(e.status as InvestigationStatus)) continue;
        const entry: InvestigationEntry = { status: e.status as InvestigationStatus };
        if (e.date) { if (!isDate(e.date)) throw new Error(`${name}: expected a date`); entry.date = e.date; }
        if (e.result) { if (typeof e.result !== "string" || e.result.length > 1000) throw new Error(`${name}: result too long`); entry.result = e.result.trim(); }
        out[name] = entry;
      }
      return out as Data;
    }
    case "recommendations": {
      if (!input || typeof input !== "object") throw new Error("Expected an object");
      const src = input as Data;
      const allowed = recommendationList(module);
      const selected = Array.isArray(src.selected) ? allowed.filter((o) => (src.selected as unknown[]).includes(o)) : [];
      const out: RecommendationsData = { selected };
      for (const k of ["other", "remarks"] as const) {
        const v = src[k];
        if (v === undefined || v === null || v === "") continue;
        if (typeof v !== "string" || v.length > 3000) throw new Error("Recommendation text too long");
        out[k] = v.trim();
      }
      if (src.follow_up_date) { if (!isDate(src.follow_up_date)) throw new Error("Follow-up: expected a date"); out.follow_up_date = src.follow_up_date as string; }
      return out as unknown as Data;
    }
    case "note": {
      const src = (input ?? {}) as Data;
      if (typeof src.text !== "string" || !src.text.trim()) throw new Error("Note text is required");
      if (src.text.length > 20000) throw new Error("Note is too long");
      const out: NoteData = { text: src.text.trim() };
      const s = src.source as NoteData["source"] | undefined;
      if (s && typeof s.attachment_id === "string" && typeof s.name === "string") out.source = { attachment_id: s.attachment_id.slice(0, 40), name: s.name.slice(0, 200) };
      return out as unknown as Data;
    }
  }
}

/** Readable "label: value" lines for PDFs and summaries. */
export function describeFields(fields: FieldDef[], data: Data): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  for (const f of fields) {
    const v = data[f.key];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) continue;
    let text: string;
    if (Array.isArray(v)) text = v.join(", ");
    else if (typeof v === "boolean") text = v ? "Yes" : "No";
    else if (f.type === "scale") text = `${v} / ${f.max}`;
    else text = String(v);
    out.push({ label: f.label, value: text });
  }
  return out;
}
