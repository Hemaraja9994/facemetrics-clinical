import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { getPhoto } from "@/lib/server/photos";
import { consentFor } from "@/lib/server/consent";

type Ctx = { params: Promise<{ id: string }> };

async function lookup(id: string) {
  const img = await env().DB.prepare(
    "SELECT i.r2_key, i.mime, s.subject_id FROM images i JOIN sessions s ON s.id = i.session_id JOIN subjects p ON p.id = s.subject_id WHERE i.id = ? AND i.deleted_at IS NULL AND p.deleted_at IS NULL")
    .bind(id).first<{ r2_key: string; mime: string; subject_id: string }>();
  if (!img) throw new HttpError(404, "Image not found");
  const c = await consentFor(img.subject_id);
  if (c?.current.publication.status !== "given") throw new HttpError(403, "Publication consent is not recorded for this patient");
  return img;
}

/** The photograph for building a publication copy: served only while publication consent is current. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const img = await lookup(id);
  const body = await getPhoto(img.r2_key);
  if (!body) throw new HttpError(404, "Image file missing");
  return new Response(body, { headers: { "Content-Type": img.mime, "Cache-Control": "no-store" } });
});

/** Records that a masked publication copy was saved (the copy itself never reaches the server). */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  await lookup(id);
  const b = await readJson<{ purpose?: string; eyes_masked?: boolean }>(req);
  await audit(user.email, "publication_export", "image", id, { eyes_masked: b.eyes_masked !== false, purpose: typeof b.purpose === "string" ? b.purpose.slice(0, 200) : null });
  return Response.json({ ok: true });
});
