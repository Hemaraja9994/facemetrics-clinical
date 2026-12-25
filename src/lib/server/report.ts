import "server-only";
import { env, HttpError } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { getSettings } from "@/lib/server/settings";
import { stableStringify, type RecordOut, type ReportContent, type SessionReport, type Signoff } from "@/lib/report";

interface RecRow { id: string; kind: string; data_json: string; created_by: string; created_at: string }
const rec = (r: RecRow): RecordOut => ({ id: r.id, data: JSON.parse(r.data_json), created_by: r.created_by, created_at: r.created_at });

/** Everything a session report shows, in a fixed shape that is hashed for sign-off. */
export async function sessionReportContent(sessionId: string): Promise<ReportContent> {
  await ensureClinicalSchema();
  const db = env().DB;
  const s = await db.prepare(
    `SELECT s.id, s.subject_id, s.module, s.timepoint, s.days_from_surgery, s.procedure, s.indication, s.created_at,
            p.age_years, p.sex, p.consent_photography, p.consent_research, p.consent_publication
     FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL`).bind(sessionId)
    .first<Record<string, string | number | null>>();
  if (!s) throw new HttpError(404, "Session not found");
  const [imgs, ms, fs, sessRecs, history, counsel] = await Promise.all([
    db.prepare("SELECT id, view, captured_at, quality_passed, override_reason, json_extract(camera_json, '$.source') AS source FROM images WHERE session_id = ? AND deleted_at IS NULL ORDER BY captured_at, id").bind(sessionId).all<Record<string, string | number | null>>(),
    db.prepare(`SELECT m.id, m.image_id, m.results_json FROM measurement_sets m JOIN images i ON i.id = m.image_id
      WHERE i.session_id = ? AND i.deleted_at IS NULL AND m.created_at = (SELECT MAX(created_at) FROM measurement_sets x WHERE x.image_id = m.image_id)`).bind(sessionId).all<{ id: string; image_id: string; results_json: string }>(),
    db.prepare("SELECT key, value, entered_by, created_at FROM findings WHERE session_id = ? ORDER BY created_at, rowid").bind(sessionId).all<{ key: string; value: string | null; entered_by: string; created_at: string }>(),
    db.prepare("SELECT id, kind, data_json, created_by, created_at FROM clinical_records WHERE session_id = ? AND deleted_at IS NULL ORDER BY created_at, rowid").bind(sessionId).all<RecRow>(),
    db.prepare("SELECT id, kind, data_json, created_by, created_at FROM clinical_records WHERE subject_id = ? AND kind = 'case_history' AND deleted_at IS NULL ORDER BY created_at DESC, rowid DESC LIMIT 1").bind(s.subject_id).first<RecRow>(),
    db.prepare("SELECT id, kind, version, title, notes, follow_up_on FROM counselling_records WHERE session_id = ? AND include_in_report = 1 AND deleted_at IS NULL ORDER BY created_at").bind(sessionId)
      .all<{ id: string; kind: string; version: number; title: string; notes: string | null; follow_up_on: string | null }>()
      .catch(() => ({ results: [] as { id: string; kind: string; version: number; title: string; notes: string | null; follow_up_on: string | null }[] })),
  ]);
  const msBy = new Map(ms.results.map((m) => [m.image_id, m]));
  const latestFinding = new Map<string, (typeof fs.results)[number]>();
  for (const f of fs.results) latestFinding.set(f.key, f);
  const latest = (k: string) => { const xs = sessRecs.results.filter((r) => r.kind === k); return xs.length ? rec(xs[xs.length - 1]) : null; };
  return {
    session: { id: String(s.id), subject_id: String(s.subject_id), module: String(s.module), timepoint: String(s.timepoint), days_from_surgery: s.days_from_surgery as number | null, procedure: s.procedure as string | null, indication: s.indication as string | null, created_at: String(s.created_at) },
    subject: { id: String(s.subject_id), age_years: s.age_years as number | null, sex: s.sex as string | null, consent_photography: Number(s.consent_photography), consent_research: Number(s.consent_research), consent_publication: Number(s.consent_publication) },
    images: imgs.results.map((i) => {
      const m = msBy.get(String(i.id));
      return { id: String(i.id), view: String(i.view), captured_at: String(i.captured_at), quality_passed: Number(i.quality_passed), override_reason: i.override_reason as string | null, ...photoSource(i.source), measurement_set_id: m?.id ?? null, results: m ? JSON.parse(m.results_json) : [] };
    }),
    findings: [...latestFinding.values()].filter((f) => f.value !== null && f.value !== ""),
    case_history: history ? rec(history) : null,
    investigations: latest("investigations"),
    assessment: latest("assessment"),
    recommendations: latest("recommendations"),
    notes: sessRecs.results.filter((r) => r.kind === "note").map(rec),
    counselling: counsel.results,
  };
}

export async function reportHash(content: ReportContent): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(stableStringify(content)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buildSessionReport(sessionId: string, viewer: string): Promise<SessionReport> {
  const content = await sessionReportContent(sessionId);
  const [hash, settings] = await Promise.all([reportHash(content), getSettings()]);
  const { results } = await env().DB.prepare(
    `SELECT s.*, p.signature_png FROM signoffs s LEFT JOIN clinician_profiles p ON p.email = s.signer_email
     WHERE s.session_id = ? ORDER BY s.signed_at, s.rowid`).bind(sessionId).all<Omit<Signoff, "changed">>();
  return {
    content, hash, settings,
    signoffs: results.map((r) => ({ ...r, changed: r.report_hash !== hash })),
    generated_at: new Date().toISOString(), generated_by: viewer,
  };
}

/**
 * Uploaded and imported photos carry their source in the report; live captures carry nothing,
 * so reports signed before photo upload existed keep the same content and code.
 */
function photoSource(v: unknown): { source?: "upload" | "import" } {
  return v === "upload" || v === "import" ? { source: v } : {};
}
