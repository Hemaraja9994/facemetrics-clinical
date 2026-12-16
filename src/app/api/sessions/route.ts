import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { MODULE_BY_ID } from "@/lib/modules/registry";

export const GET = handle(async (req: Request) => {
  await requireUser(req);
  const { results } = await env().DB.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL) AS image_count,
            (SELECT i.id FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL ORDER BY (i.view = 'frontal') DESC, i.created_at DESC LIMIT 1) AS thumb_id,
            (SELECT GROUP_CONCAT(DISTINCT i.view) FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL) AS views_done
     FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE p.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 50`).all();
  return Response.json(results);
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  const b = await readJson<{ subject_id: string; module: string; timepoint: string; days_from_surgery?: number; procedure?: string; indication?: string; notes?: string }>(req);
  if (!MODULE_BY_ID[b.module as keyof typeof MODULE_BY_ID]) throw new HttpError(400, "Unknown module");
  if (!b.timepoint) throw new HttpError(400, "Timepoint required");
  const subj = await env().DB.prepare("SELECT consent_photography FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(b.subject_id).first<{ consent_photography: number }>();
  if (!subj) throw new HttpError(404, "Subject not found");
  if (!subj.consent_photography) throw new HttpError(409, "Photography consent not recorded for this subject");
  const id = newId("SE", 8);
  await env().DB.prepare(
    "INSERT INTO sessions (id, subject_id, module, timepoint, days_from_surgery, procedure, indication, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(id, b.subject_id, b.module, str(b.timepoint, 40), b.days_from_surgery ?? null, str(b.procedure, 300), str(b.indication, 1000), str(b.notes), user.email).run();
  await audit(user.email, "create", "session", id, { subject_id: b.subject_id, module: b.module, timepoint: b.timepoint });
  return Response.json({ id }, { status: 201 });
});
