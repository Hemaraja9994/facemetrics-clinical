import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

/** Photos of the study's module and view that are not yet in the study. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const { id } = await params;
  const db = env().DB;
  const st = await db.prepare("SELECT module, view FROM reliability_studies WHERE id = ?").bind(id).first<{ module: string; view: string }>();
  if (!st) throw new HttpError(404, "Study not found");
  const { results } = await db.prepare(
    `SELECT i.id, i.captured_at, s.subject_id, s.timepoint FROM images i JOIN sessions s ON s.id = i.session_id JOIN subjects p ON p.id = s.subject_id
     WHERE s.module = ? AND i.view = ? AND i.deleted_at IS NULL AND p.deleted_at IS NULL
       AND i.id NOT IN (SELECT image_id FROM reliability_items WHERE study_id = ?)
     ORDER BY i.captured_at DESC LIMIT 500`).bind(st.module, st.view, id).all();
  return Response.json(results);
});
