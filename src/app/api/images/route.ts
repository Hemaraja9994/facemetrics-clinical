import { audit, env, handle, HttpError, newId, requireUser, str } from "@/lib/server/context";
import { putPhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";
import type { ViewId } from "@/lib/types";

import { ALL_VIEWS as VIEWS } from "@/lib/modules/registry";
// Uploaded DSLR photos are kept at up to 6000 px on the long side; Workers KV takes values up to 25 MiB.
const MAX_BYTES = 20 * 1024 * 1024;
const SOURCES = ["live", "live_external", "upload", "import"] as const;

/**
 * Upload a photograph (multipart): a live capture, a camera photo uploaded into a view, or an
 * earlier photo imported retrospectively. Images are re-encoded client-side from canvas, so they
 * carry no EXIF/GPS. For imports, captured_at is the date the photo was taken (from the camera,
 * checked by the clinician); otherwise it is the time of saving.
 */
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
  const localOnly = form.get("storage") === "local";
  if (!localOnly && !(file instanceof File)) throw new HttpError(400, "File missing");
  if (!localOnly && file instanceof File && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new HttpError(415, "Unsupported image type");
  if (!localOnly && file instanceof File && file.size > MAX_BYTES) throw new HttpError(413, "Image too large");
  if (!(width > 0 && height > 0)) throw new HttpError(400, "Invalid dimensions");
  if (!passed && !override) throw new HttpError(400, "Quality gate failed: an override reason is required");
  let source: string = "live";
  try { const c = camera ? JSON.parse(camera) as { source?: string } : {}; if (c.source) source = c.source; } catch { throw new HttpError(400, "Invalid camera details"); }
  if (!(SOURCES as readonly string[]).includes(source)) throw new HttpError(400, "Invalid photo source");
  const takenAt = parseTakenAt(form.get("captured_at"), source);

  const e = env();
  const s = await e.DB.prepare("SELECT s.id FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL AND p.consent_photography = 1").bind(sessionId).first();
  if (!s) throw new HttpError(404, "Session not found or photography consent missing");

  const id = newId("IM", 10);
  const mime = localOnly ? "image/jpeg" : (file as File).type;
  const key = localOnly ? `local:${id}` : `sessions/${sessionId}/${id}.${mime.split("/")[1]}`;
  if (!localOnly) await putPhoto(key, file as File, { sessionId, view });
  await ensureClinicalSchema();
  await e.DB.prepare(
    `INSERT INTO images (id, session_id, view, r2_key, width, height, mime, captured_at, quality_json, quality_passed, override_reason, camera_json, created_by, storage)
     VALUES (?,?,?,?,?,?,?,COALESCE(?, datetime('now')),?,?,?,?,?,?)`)
    .bind(id, sessionId, view, key, width, height, mime, takenAt, qualityJson, passed ? 1 : 0, override, camera, user.email, localOnly ? "local" : "cloud").run();
  await audit(user.email, source === "import" ? "import" : source === "upload" ? "upload" : "capture", "image", id, { sessionId, view, source, captured_at: takenAt, quality_passed: passed, override_reason: override, storage: localOnly ? "local" : "cloud" });
  return Response.json({ id }, { status: 201 });
});

/** Only an imported earlier photo carries its own date. Stored as "YYYY-MM-DD HH:MM:SS", like datetime('now'). */
function parseTakenAt(v: FormDataEntryValue | null, source: string): string | null {
  if (source !== "import") return null;
  const raw = typeof v === "string" ? v.trim() : "";
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw);
  if (!m) throw new HttpError(400, "The date the photo was taken is required");
  const [, y, mo, d, h = "12", mi = "00", se = "00"] = m;
  const t = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se);
  if (Number.isNaN(t) || +y < 1990 || t > Date.now() + 36 * 3600 * 1000) throw new HttpError(400, "The date the photo was taken is not valid");
  return `${y}-${mo}-${d} ${h}:${mi}:${se}`;
}
