import { audit, env, handle, HttpError, readJson, requireUser, str } from "@/lib/server/context";
import { photos } from "@/lib/server/photos";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  const { id } = await params;
  const db = env().DB;
  const subject = await db.prepare("SELECT * FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(id).first();
  if (!subject) throw new HttpError(404, "Subject not found");
  const { results: sessions } = await db.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL) AS image_count
     FROM sessions s WHERE s.subject_id = ? ORDER BY s.created_at`).bind(id).all();
  return Response.json({ subject, sessions });
});

const EDITABLE = ["age_years", "sex", "ancestry_region", "family_origin_region", "skin_tone", "previous_surgery", "trauma", "medical_history",
  "consent_photography", "consent_research", "consent_publication", "retention_until"] as const;

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const b = await readJson<Record<string, unknown>>(req);
  const sets: string[] = [], vals: unknown[] = [];
  for (const k of EDITABLE) {
    if (!(k in b)) continue;
    let v = b[k];
    if (k.startsWith("consent_")) v = v ? 1 : 0;
    else if (k === "age_years") v = v === null ? null : Number(v);
    else v = str(v, 2000);
    sets.push(`${k} = ?`); vals.push(v);
  }
  if (!sets.length) throw new HttpError(400, "Nothing to update");
  if ("consent_photography" in b || "consent_research" in b || "consent_publication" in b) {
    sets.push("consent_recorded_by = ?", "consent_at = datetime('now')"); vals.push(user.email);
  }
  const r = await env().DB.prepare(`UPDATE subjects SET ${sets.join(", ")} WHERE id = ? AND deleted_at IS NULL`).bind(...vals, id).run();
  if (!r.meta.changes) throw new HttpError(404, "Subject not found");
  await audit(user.email, "update", "subject", id, b);
  return Response.json({ ok: true });
});

/** Soft delete (data-retention control). Photos are removed from storage; audit trail is kept. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin"]);
  const { id } = await params;
  const { reason } = await readJson<{ reason?: string }>(req);
  if (!reason) throw new HttpError(400, "A reason is required");
  const e = env();
  const { results } = await e.DB.prepare(
    "SELECT i.id, i.r2_key FROM images i JOIN sessions s ON s.id = i.session_id WHERE s.subject_id = ? AND i.deleted_at IS NULL").bind(id).all<{ id: string; r2_key: string }>();
  const store = photos();
  for (const img of results) await store.delete(img.r2_key);
  await e.DB.batch([
    e.DB.prepare("UPDATE images SET deleted_at = datetime('now') WHERE session_id IN (SELECT id FROM sessions WHERE subject_id = ?)").bind(id),
    e.DB.prepare("UPDATE subjects SET deleted_at = datetime('now'), medical_history = NULL, previous_surgery = NULL, trauma = NULL WHERE id = ?").bind(id),
  ]);
  await audit(user.email, "delete", "subject", id, { reason, photos_removed: results.length });
  return Response.json({ ok: true });
});
