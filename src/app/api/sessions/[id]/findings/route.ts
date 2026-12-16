import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";

type Ctx = { params: Promise<{ id: string }> };

/** Surgeon-entered findings are append-only: a new value supersedes, history is preserved. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const b = await readJson<{ key: string; value: string }>(req);
  if (!b.key || !/^[a-z0-9_]{1,60}$/.test(b.key)) throw new HttpError(400, "Invalid key");
  const fid = newId("FI", 8);
  await env().DB.prepare("INSERT INTO findings (id, session_id, key, value, entered_by) VALUES (?,?,?,?,?)").bind(fid, id, b.key, str(b.value, 4000), user.email).run();
  await audit(user.email, "record_finding", "session", id, { key: b.key });
  return Response.json({ id: fid }, { status: 201 });
});
