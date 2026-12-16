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
    `SELECT id, view, width, height, captured_at, quality_passed, override_reason, quality_json, created_by, json_extract(camera_json, '$.source') AS source
     FROM images WHERE session_id = ? AND deleted_at IS NULL ORDER BY captured_at`).bind(id).all();
  const { results: findings } = await db.prepare("SELECT * FROM findings WHERE session_id = ? ORDER BY created_at").bind(id).all();
  const { results: ms } = await db.prepare(
    `SELECT m.image_id, m.results_json FROM measurement_sets m JOIN images i ON i.id = m.image_id
     WHERE i.session_id = ? AND i.deleted_at IS NULL AND m.created_at = (SELECT MAX(created_at) FROM measurement_sets x WHERE x.image_id = m.image_id)`).bind(id).all<{ image_id: string; results_json: string }>();
  const measurements = Object.fromEntries(ms.map((m) => [m.image_id, JSON.parse(m.results_json)]));
  return Response.json({ session, images, findings, measurements });
});
