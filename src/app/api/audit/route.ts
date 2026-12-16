import { env, handle, HttpError, requireUser } from "@/lib/server/context";

export const GET = handle(async (req: Request) => {
  await requireUser(req, ["admin", "surgeon"]);
  const u = new URL(req.url);
  const type = u.searchParams.get("type"), id = u.searchParams.get("id");
  if (!type || !id) throw new HttpError(400, "type and id required");
  const { results } = await env().DB.prepare("SELECT at, actor, action, entity_type, entity_id, detail_json FROM audit_log WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC LIMIT 200").bind(type, id).all();
  return Response.json(results);
});
