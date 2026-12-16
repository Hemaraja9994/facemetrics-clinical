import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Study overview. Raters see codes, not subject IDs. Other raters' landmark points are never
 * returned here; measurement results are returned only with ?analysis=1 (for the analysis view).
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const db = env().DB;
  const study = await db.prepare("SELECT * FROM reliability_studies WHERE id = ?").bind(id).first();
  if (!study) throw new HttpError(404, "Study not found");
  const { results: items } = await db.prepare(
    "SELECT it.id, it.code, it.image_id, i.width, i.height FROM reliability_items it JOIN images i ON i.id = it.image_id WHERE it.study_id = ? AND i.deleted_at IS NULL ORDER BY it.code").bind(id).all();
  const analysis = new URL(req.url).searchParams.get("analysis") === "1";
  const cols = analysis ? "r.item_id, r.rater_email, r.round, r.created_at, r.results_json, it.code" : "r.item_id, r.rater_email, r.round, r.created_at";
  const { results: ratings } = await db.prepare(
    `SELECT ${cols} FROM reliability_ratings r JOIN reliability_items it ON it.id = r.item_id WHERE r.study_id = ? ORDER BY r.created_at`).bind(id).all();
  return Response.json({ study, items, ratings, me: user.email, role: user.role });
});
