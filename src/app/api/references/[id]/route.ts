import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";

type Ctx = { params: Promise<{ id: string }> };

/** Retire (never hard-delete) a reference row, with a reason. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const { reason } = await readJson<{ reason?: string }>(req);
  if (!reason) throw new HttpError(400, "A reason is required");
  const r = await env().DB.prepare("UPDATE reference_ranges SET active = 0 WHERE id = ? AND active = 1").bind(id).run();
  if (!r.meta.changes) throw new HttpError(404, "Not found");
  await audit(user.email, "retire", "reference_range", id, { reason });
  return Response.json({ ok: true });
});
