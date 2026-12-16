import { audit, env, handle, HttpError, newId, requireUser, str } from "@/lib/server/context";
import type { ViewId } from "@/lib/types";

const VIEWS: ViewId[] = ["frontal", "frontal_smile", "right_lateral", "left_lateral", "right_oblique", "left_oblique", "basal"];
const MAX_BYTES = 12 * 1024 * 1024;

/** Upload a captured photograph (multipart). Images are re-encoded client-side from canvas, so they carry no EXIF/GPS. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  const form = await req.formData();
  const sessionId = String(form.get("session_id") ?? "");
  const view = String(form.get("view") ?? "") as ViewId;
  const file = form.get("file");
  const width = Number(form.get("width")), height = Number(form.get("height"));
  const qualityJson = str(form.get("quality_json") as string | null, 20000);
  const passed = form.get("quality_passed") === "true";
  const override = str(form.get("override_reason") as string | null, 500);
  const camera = str(form.get("camera_json") as string | null, 4000);

  if (!VIEWS.includes(view)) throw new HttpError(400, "Invalid view");
  if (!(file instanceof File)) throw new HttpError(400, "File missing");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new HttpError(415, "Unsupported image type");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Image too large");
  if (!(width > 0 && height > 0)) throw new HttpError(400, "Invalid dimensions");
  if (!passed && !override) throw new HttpError(400, "Quality gate failed: an override reason is required");

  const e = env();
  const s = await e.DB.prepare("SELECT s.id FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL AND p.consent_photography = 1").bind(sessionId).first();
  if (!s) throw new HttpError(404, "Session not found or photography consent missing");

  const id = newId("IM", 10);
  const key = `sessions/${sessionId}/${id}.${file.type.split("/")[1]}`;
  await e.PHOTOS.put(key, file.stream(), { httpMetadata: { contentType: file.type }, customMetadata: { sessionId, view } });
  await e.DB.prepare(
    `INSERT INTO images (id, session_id, view, r2_key, width, height, mime, captured_at, quality_json, quality_passed, override_reason, camera_json, created_by)
     VALUES (?,?,?,?,?,?,?,datetime('now'),?,?,?,?,?)`)
    .bind(id, sessionId, view, key, width, height, file.type, qualityJson, passed ? 1 : 0, override, camera, user.email).run();
  await audit(user.email, "capture", "image", id, { sessionId, view, quality_passed: passed, override_reason: override });
  return Response.json({ id }, { status: 201 });
});
