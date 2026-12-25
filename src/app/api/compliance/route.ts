import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { eraseSubject } from "@/lib/server/erasure";

/** Subjects past retain_until, for the compliance panel. */
export const GET = handle(async (req: Request) => {
  await requireUser(req, ["admin"]);
  const today = new Date().toISOString().slice(0, 10);
  const { results } = await env().DB.prepare(
    `SELECT id, retention_until, created_at, consent_research,
            (SELECT COUNT(*) FROM sessions s WHERE s.subject_id = subjects.id) AS session_count
     FROM subjects WHERE deleted_at IS NULL AND retention_until IS NOT NULL AND retention_until < ?
     ORDER BY retention_until`).bind(today).all();
  return Response.json({ today, subjects: results });
});

/** Admin purge of one overdue subject. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin"]);
  const { id, reason } = await readJson<{ id?: string; reason?: string }>(req);
  if (!id || !reason) throw new HttpError(400, "Subject id and reason are required");
  const row = await env().DB.prepare("SELECT id, retention_until FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(id)
    .first<{ id: string; retention_until: string | null }>();
  if (!row) throw new HttpError(404, "Subject not found");
  const today = new Date().toISOString().slice(0, 10);
  if (!row.retention_until || row.retention_until >= today) throw new HttpError(409, "This subject is not past the retention date");
  const counts = await eraseSubject(id);
  await audit(user.email, "retention_purge", "subject", id, { reason, ...counts });
  return Response.json({ ok: true, ...counts });
});
