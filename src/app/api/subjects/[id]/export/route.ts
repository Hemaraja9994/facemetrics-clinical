import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

/** One-click export of all records held for one coded patient (DPDP / HIPAA access request). */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const { id } = await params;
  const db = env().DB;
  const subject = await db.prepare("SELECT * FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(id).first();
  if (!subject) throw new HttpError(404, "Subject not found");
  const { results: sessions } = await db.prepare("SELECT * FROM sessions WHERE subject_id = ? ORDER BY created_at").bind(id).all();
  const { results: images } = await db.prepare(
    "SELECT i.id, i.session_id, i.view, i.width, i.height, i.captured_at, i.quality_passed, i.storage FROM images i JOIN sessions s ON s.id = i.session_id WHERE s.subject_id = ? AND i.deleted_at IS NULL")
    .bind(id).all();
  const { results: records } = await db.prepare("SELECT id, session_id, kind, data_json, created_by, created_at FROM clinical_records WHERE subject_id = ? AND deleted_at IS NULL").bind(id).all();
  const { results: proms } = await db.prepare("SELECT id, session_id, instrument, answers_json, score, completed_by, language, created_at FROM prom_responses WHERE subject_id = ? AND deleted_at IS NULL").bind(id).all();
  const { results: consents } = await db.prepare("SELECT scope, status, signed_on, form_ref, note, recorded_by, recorded_at FROM photo_consents WHERE subject_id = ?").bind(id).all();
  const { results: attachments } = await db.prepare("SELECT id, session_id, file_name, mime, size_bytes, created_at FROM attachments WHERE subject_id = ? AND deleted_at IS NULL").bind(id).all();
  const { results: counselling } = await db.prepare("SELECT id, session_id, kind, version, title, notes, include_in_report, follow_up_on, created_at FROM counselling_records WHERE subject_id = ? AND deleted_at IS NULL").bind(id).all();
  await audit(user.email, "export_subject", "subject", id);
  const body = {
    format: "facemetrics-subject-export",
    exportedAt: new Date().toISOString(),
    exportedBy: user.email,
    notice: "Coded records held for this subject. Photographs stored on a device in local-only mode are not in this file.",
    subject, sessions, images, records, questionnaires: proms, consents, attachments, counselling,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="facemetrics-${id}-records.json"` },
  });
});
