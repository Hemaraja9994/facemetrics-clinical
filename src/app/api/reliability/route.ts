import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { MODULE_BY_ID, moduleViews } from "@/lib/modules/registry";
import type { ModuleId, ViewId } from "@/lib/types";

export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const { results } = await env().DB.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM reliability_items i WHERE i.study_id = s.id) AS items,
            (SELECT COUNT(DISTINCT rater_email) FROM reliability_ratings r WHERE r.study_id = s.id) AS raters,
            (SELECT COUNT(*) FROM reliability_ratings r WHERE r.study_id = s.id) AS ratings
     FROM reliability_studies s ORDER BY s.created_at DESC`).all();
  return Response.json(results);
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const b = await readJson<{ name: string; module: ModuleId; view: ViewId; min_gap_days?: number }>(req);
  const name = str(b.name, 200);
  if (!name?.trim()) throw new HttpError(400, "Give the study a name");
  const mod = MODULE_BY_ID[b.module];
  if (!mod) throw new HttpError(400, "Unknown module");
  if (!moduleViews(mod).includes(b.view)) throw new HttpError(400, "This view is not used by the module");
  const gap = b.min_gap_days === undefined ? 14 : Number(b.min_gap_days);
  if (!Number.isInteger(gap) || gap < 1 || gap > 365) throw new HttpError(400, "Gap must be 1 to 365 days");
  const id = newId("RS", 8);
  await env().DB.prepare("INSERT INTO reliability_studies (id, name, module, view, min_gap_days, created_by) VALUES (?,?,?,?,?,?)")
    .bind(id, name.trim(), b.module, b.view, gap, user.email).run();
  await audit(user.email, "create_reliability_study", "reliability_study", id, { module: b.module, view: b.view, min_gap_days: gap });
  return Response.json({ id }, { status: 201 });
});
