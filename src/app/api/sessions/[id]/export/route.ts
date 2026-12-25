import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { QUALITY_VERSION } from "@/lib/quality/gates";
import { REFERENCE_VERSION } from "@/lib/reference/india";

type Ctx = { params: Promise<{ id: string }> };

/** Exportable JSON: landmarks + measurements + metadata, with all version stamps. No images, no identity. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  const { id } = await params;
  const db = env().DB;
  const session = await db.prepare(
    "SELECT s.id, s.subject_id, s.module, s.timepoint, s.days_from_surgery, s.procedure, s.created_at, p.age_years, p.sex, p.consent_research, p.consent_publication FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL").bind(id).first();
  if (!session) throw new HttpError(404, "Session not found");
  if (!(session as { consent_research?: number }).consent_research) throw new HttpError(403, "Research consent is required before exporting this session for a study");
  const { results: images } = await db.prepare("SELECT id, view, width, height, captured_at, quality_passed, override_reason, quality_json, json_extract(camera_json, '$.source') AS source FROM images WHERE session_id = ? AND deleted_at IS NULL").bind(id).all<Record<string, unknown>>();
  const out = [];
  for (const img of images) {
    const lms = await db.prepare("SELECT id, source, model_version, mapping_version, confidence_method, landmarks_json, created_by, created_at FROM landmark_sets WHERE image_id = ? ORDER BY created_at DESC LIMIT 1").bind(img.id).first<Record<string, string>>();
    const ms = await db.prepare("SELECT protocol_version, calibration_json, results_json, created_at FROM measurement_sets WHERE image_id = ? ORDER BY created_at DESC LIMIT 1").bind(img.id).first<Record<string, string>>();
    out.push({
      ...img, quality: img.quality_json ? JSON.parse(String(img.quality_json)) : null, quality_json: undefined,
      landmarks: lms ? { ...lms, landmarks: JSON.parse(lms.landmarks_json), landmarks_json: undefined } : null,
      measurements: ms ? { protocol_version: ms.protocol_version, calibration: JSON.parse(ms.calibration_json), results: JSON.parse(ms.results_json), created_at: ms.created_at } : null,
    });
  }
  await audit(user.email, "export_json", "session", id);
  const body = {
    format: "facemetrics-export", formatVersion: 1, exportedAt: new Date().toISOString(), exportedBy: user.email,
    versions: { protocol: PROTOCOL_VERSION, landmarkMapping: MAPPING_VERSION, quality: QUALITY_VERSION, reference: REFERENCE_VERSION },
    disclaimer: "Descriptive measurements for clinician interpretation. Not a diagnosis. Millimetre values only where calibration is recorded.",
    session, images: out,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="facemetrics-${id}.json"` },
  });
});
