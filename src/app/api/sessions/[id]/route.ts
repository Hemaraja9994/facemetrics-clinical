import { env, handle, HttpError, requireUser } from "@/lib/server/context";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  const { id } = await params;
  const db = env().DB;
  const session = await db.prepare(
    "SELECT s.*, p.sex AS subject_sex, p.age_years AS subject_age FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL").bind(id).first();
  if (!session) throw new HttpError(404, "Session not found");
  const { results: images } = await db.prepare(
    `SELECT id, view, width, height, captured_at, quality_passed, override_reason, quality_json, created_by
     FROM images WHERE session_id = ? AND deleted_at IS NULL ORDER BY captured_at`).bind(id).all();
  const { results: findings } = await db.prepare("SELECT * FROM findings WHERE session_id = ? ORDER BY created_at").bind(id).all();
  return Response.json({ session, images, findings });
});
