import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { requiredLandmarks } from "@/lib/reliability";
import type { ModuleId, ViewId } from "@/lib/types";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

/** What a rater needs to rate one photo: the photo, the points to place, and only their own earlier ratings' dates. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const { id, itemId } = await params;
  const db = env().DB;
  const row = await db.prepare(
    `SELECT it.id, it.code, it.image_id, i.width, i.height, s.module, s.view, s.min_gap_days, s.name AS study_name
     FROM reliability_items it JOIN images i ON i.id = it.image_id JOIN reliability_studies s ON s.id = it.study_id
     WHERE it.id = ? AND it.study_id = ?`).bind(itemId, id).first<{ id: string; code: string; image_id: string; width: number; height: number; module: ModuleId; view: ViewId; min_gap_days: number; study_name: string }>();
  if (!row) throw new HttpError(404, "Photo not found in this study");
  const { results: mine } = await db.prepare("SELECT round, created_at FROM reliability_ratings WHERE item_id = ? AND rater_email = ?").bind(itemId, user.email).all<{ round: number; created_at: string }>();
  return Response.json({ ...row, required: requiredLandmarks(row.module, row.view), mine });
});
