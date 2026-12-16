import { cleanRecord, KIND_SCOPE, RECORD_KINDS, type RecordKind } from "@/lib/clinical";
import { audit, env, handle, HttpError, newId, readJson, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import type { ModuleId } from "@/lib/types";

interface Row { id: string; subject_id: string; session_id: string | null; kind: RecordKind; data_json: string; created_by: string; created_at: string }
const shape = (r: Row) => ({ id: r.id, subject_id: r.subject_id, session_id: r.session_id, kind: r.kind, data: JSON.parse(r.data_json), created_by: r.created_by, created_at: r.created_at });

/** GET ?subject=FM-… → case history and monitoring;  GET ?session=SE-… → investigations, recommendations, notes. */
export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const url = new URL(req.url);
  const db = env().DB;
  const subject = url.searchParams.get("subject");
  const session = url.searchParams.get("session");
  if (subject) {
    const { results } = await db.prepare(
      "SELECT * FROM clinical_records WHERE subject_id = ? AND kind IN ('case_history','monitoring') AND deleted_at IS NULL ORDER BY created_at, rowid").bind(subject).all<Row>();
    const history = results.filter((r) => r.kind === "case_history");
    return Response.json({
      case_history: history.length ? shape(history[history.length - 1]) : null,
      case_history_versions: history.length,
      monitoring: results.filter((r) => r.kind === "monitoring").map(shape),
    });
  }
  if (session) {
    const { results } = await db.prepare(
      "SELECT * FROM clinical_records WHERE session_id = ? AND deleted_at IS NULL ORDER BY created_at, rowid").bind(session).all<Row>();
    const latest = (k: RecordKind) => { const xs = results.filter((r) => r.kind === k); return xs.length ? shape(xs[xs.length - 1]) : null; };
    return Response.json({ investigations: latest("investigations"), assessment: latest("assessment"), recommendations: latest("recommendations"), notes: results.filter((r) => r.kind === "note").map(shape) });
  }
  throw new HttpError(400, "Give a subject or a session");
});

export const POST = handle(async (req: Request) => {
  const b = await readJson<{ kind: RecordKind; subject_id?: string; session_id?: string; data: unknown; ai_draft_id?: string }>(req);
  if (!RECORD_KINDS.includes(b.kind)) throw new HttpError(400, "Unknown record type");
  // Recommendations are a clinical decision: surgeons and admins only.
  const user = await requireUser(req, b.kind === "recommendations" || b.kind === "assessment" ? ["admin", "surgeon"] : ["admin", "surgeon", "staff"]);
  await ensureClinicalSchema();
  const db = env().DB;
  let subjectId: string | null = null;
  let sessionId: string | null = null;
  let moduleId: ModuleId | null = null;
  if (b.session_id) {
    const s = await db.prepare("SELECT s.id, s.subject_id, s.module FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL")
      .bind(b.session_id).first<{ id: string; subject_id: string; module: ModuleId }>();
    if (!s) throw new HttpError(404, "Session not found");
    sessionId = s.id; subjectId = s.subject_id; moduleId = s.module;
  } else if (b.subject_id) {
    const p = await db.prepare("SELECT id FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(b.subject_id).first<{ id: string }>();
    if (!p) throw new HttpError(404, "Subject not found");
    subjectId = p.id;
  }
  if (!subjectId) throw new HttpError(400, "Give a subject or a session");
  if (KIND_SCOPE[b.kind] === "session" && !sessionId) throw new HttpError(400, "This record belongs to a session");
  let data: unknown;
  try { data = cleanRecord(b.kind, b.data, moduleId); } catch (e) { throw new HttpError(400, (e as Error).message); }
  const id = newId("CR", 10);
  await db.prepare("INSERT INTO clinical_records (id, subject_id, session_id, kind, data_json, created_by) VALUES (?,?,?,?,?,?)")
    .bind(id, subjectId, sessionId, b.kind, JSON.stringify(data), user.email).run();
  if (b.kind === "assessment" && typeof b.ai_draft_id === "string" && sessionId) {
    // Links the AI draft to the clinician's version that was saved from it (for the validation export).
    await db.prepare("UPDATE ai_drafts SET accepted_record_id = ? WHERE id = ? AND session_id = ? AND accepted_record_id IS NULL").bind(id, b.ai_draft_id, sessionId).run();
  }
  await audit(user.email, `record_${b.kind}`, sessionId ? "session" : "subject", sessionId ?? subjectId, { record: id });
  return Response.json({ id }, { status: 201 });
});

/** Notes and monitoring entries can be withdrawn by their author or an admin; the row stays for the audit trail. */
export const DELETE = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  await ensureClinicalSchema();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new HttpError(400, "Missing id");
  const db = env().DB;
  const r = await db.prepare("SELECT * FROM clinical_records WHERE id = ? AND deleted_at IS NULL").bind(id).first<Row>();
  if (!r) throw new HttpError(404, "Record not found");
  if (!["note", "monitoring"].includes(r.kind)) throw new HttpError(400, "Only notes and follow-up entries can be withdrawn; save a new version instead");
  if (r.created_by !== user.email && user.role !== "admin") throw new HttpError(403, "Only the author or an admin can withdraw this");
  await db.prepare("UPDATE clinical_records SET deleted_at = datetime('now') WHERE id = ?").bind(id).run();
  await audit(user.email, `withdraw_${r.kind}`, r.session_id ? "session" : "subject", r.session_id ?? r.subject_id, { record: id });
  return Response.json({ ok: true });
});
