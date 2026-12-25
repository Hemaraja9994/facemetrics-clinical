import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { getPhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

/** Streams the photograph from private storage (R2 or KV) after an access check. Never cached publicly. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const e = env();
  const img = await e.DB.prepare("SELECT i.r2_key, i.mime, i.storage FROM images i JOIN sessions s ON s.id = i.session_id JOIN subjects p ON p.id = s.subject_id WHERE i.id = ? AND i.deleted_at IS NULL AND p.deleted_at IS NULL").bind(id).first<{ r2_key: string; mime: string; storage?: string }>();
  if (!img) throw new HttpError(404, "Image not found");
  const download = new URL(req.url).searchParams.get("download") === "1";
  await audit(user.email, download ? "download_photo" : "view_photo", "image", id);
  if (img.storage === "local" || img.r2_key.startsWith("local:")) {
    throw new HttpError(404, "This photograph is stored on the capturing device only");
  }
  const body = await getPhoto(img.r2_key);
  if (!body) throw new HttpError(404, "Image file missing");
  return new Response(body, { headers: { "Content-Type": img.mime, "Cache-Control": "private, max-age=300" } });
});
