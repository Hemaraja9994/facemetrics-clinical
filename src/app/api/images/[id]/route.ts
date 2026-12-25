import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { deletePhoto } from "@/lib/server/photos";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  const { id } = await params;
  const db = env().DB;
  const image = await db.prepare(
    `SELECT i.id, i.session_id, i.view, i.width, i.height, i.captured_at, i.quality_json, i.quality_passed, i.override_reason, i.camera_json,
            s.subject_id, s.module, s.timepoint, p.sex AS subject_sex
     FROM images i JOIN sessions s ON s.id = i.session_id JOIN subjects p ON p.id = s.subject_id
     WHERE i.id = ? AND i.deleted_at IS NULL AND p.deleted_at IS NULL`).bind(id).first();
  if (!image) throw new HttpError(404, "Image not found");
  const landmarkSets = (await db.prepare("SELECT id, parent_id, source, model_version, mapping_version, confidence_method, landmarks_json, mesh_json, reason, created_by, created_at FROM landmark_sets WHERE image_id = ? ORDER BY created_at DESC").bind(id).all()).results;
  const measurementSet = await db.prepare("SELECT id, landmark_set_id, protocol_version, calibration_json, results_json, created_by, created_at FROM measurement_sets WHERE image_id = ? ORDER BY created_at DESC LIMIT 1").bind(id).first();
  return Response.json({ image, landmarkSets, measurementSet });
});

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const { reason } = await readJson<{ reason?: string }>(req);
  if (!reason) throw new HttpError(400, "A reason is required");
  const e = env();
  const img = await e.DB.prepare("SELECT r2_key FROM images WHERE id = ? AND deleted_at IS NULL").bind(id).first<{ r2_key: string }>();
  if (!img) throw new HttpError(404, "Image not found");
  if (!img.r2_key.startsWith("local:")) await deletePhoto(img.r2_key);
  await e.DB.prepare("UPDATE images SET deleted_at = datetime('now') WHERE id = ?").bind(id).run();
  await audit(user.email, "delete", "image", id, { reason });
  return Response.json({ ok: true });
});
