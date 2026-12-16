import { audit, env, handle, HttpError, newId, readJson, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

/** Add photos to a study. Each gets a neutral code (P-001, P-002 …) in random order so raters are blinded to subject and timepoint. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const { id } = await params;
  const b = await readJson<{ image_ids: string[] }>(req);
  if (!Array.isArray(b.image_ids) || !b.image_ids.length || b.image_ids.length > 200) throw new HttpError(400, "Choose 1 to 200 photos");
  const db = env().DB;
  const st = await db.prepare("SELECT module, view, closed_at FROM reliability_studies WHERE id = ?").bind(id).first<{ module: string; view: string; closed_at: string | null }>();
  if (!st) throw new HttpError(404, "Study not found");
  if (st.closed_at) throw new HttpError(409, "This study is closed");
  const count = await db.prepare("SELECT COUNT(*) AS n FROM reliability_items WHERE study_id = ?").bind(id).first<{ n: number }>();
  let next = (count?.n ?? 0) + 1;
  const ids = [...new Set(b.image_ids)].sort(() => (crypto.getRandomValues(new Uint8Array(1))[0] > 127 ? 1 : -1));
  const added: string[] = [];
  for (const imageId of ids) {
    if (typeof imageId !== "string") continue;
    const ok = await db.prepare("SELECT i.id FROM images i JOIN sessions s ON s.id = i.session_id WHERE i.id = ? AND s.module = ? AND i.view = ? AND i.deleted_at IS NULL")
      .bind(imageId, st.module, st.view).first();
    if (!ok) continue;
    const r = await db.prepare("INSERT OR IGNORE INTO reliability_items (id, study_id, image_id, code, added_by) VALUES (?,?,?,?,?)")
      .bind(newId("RI", 8), id, imageId, `P-${String(next).padStart(3, "0")}`, user.email).run();
    if (r.meta.changes) { added.push(imageId); next++; }
  }
  await audit(user.email, "add_reliability_items", "reliability_study", id, { images: added });
  return Response.json({ added: added.length }, { status: 201 });
});
