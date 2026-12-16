import { audit, env, handle, HttpError, newId, readJson, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { evaluate, landmarksToPointMap, PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import { repeatAvailableFrom, requiredLandmarks } from "@/lib/reliability";
import type { CalibrationStatus, Landmark, ModuleId, ViewId } from "@/lib/types";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

/**
 * Save one blinded rating. Measurements are computed on the server from the rater's points,
 * using the photo's current calibration so every rater is compared on the same scale.
 * Round 2 (intra-rater repeat) is accepted only after the study's minimum gap.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const { id, itemId } = await params;
  const b = await readJson<{ round: number; landmarks: Landmark[] }>(req);
  const round = Number(b.round);
  if (round !== 1 && round !== 2) throw new HttpError(400, "Round must be 1 or 2");
  const db = env().DB;
  const row = await db.prepare(
    `SELECT it.image_id, s.module, s.view, s.min_gap_days, s.closed_at FROM reliability_items it JOIN reliability_studies s ON s.id = it.study_id WHERE it.id = ? AND it.study_id = ?`)
    .bind(itemId, id).first<{ image_id: string; module: ModuleId; view: ViewId; min_gap_days: number; closed_at: string | null }>();
  if (!row) throw new HttpError(404, "Photo not found in this study");
  if (row.closed_at) throw new HttpError(409, "This study is closed");
  if (!Array.isArray(b.landmarks) || b.landmarks.length > 200) throw new HttpError(400, "Invalid landmarks");
  const required = new Set(requiredLandmarks(row.module, row.view));
  const lms = b.landmarks.filter((l) => required.has(l.id) && Number.isFinite(l.x) && Number.isFinite(l.y))
    .map((l) => ({ ...l, confidence: 1, source: "clinician" as const, modelVersion: "manual" }));
  const missing = [...required].filter((r) => !lms.find((l) => l.id === r));
  if (missing.length) throw new HttpError(400, `Place every point first (${missing.length} left)`);
  if (round === 2) {
    const first = await db.prepare("SELECT created_at FROM reliability_ratings WHERE item_id = ? AND rater_email = ? AND round = 1").bind(itemId, user.email).first<{ created_at: string }>();
    if (!first) throw new HttpError(409, "Rate this photo once before the repeat");
    const from = repeatAvailableFrom(first.created_at, row.min_gap_days);
    if (Date.now() < from.getTime()) throw new HttpError(409, `The repeat opens on ${from.toISOString().slice(0, 10)}`);
  }
  const msRow = await db.prepare("SELECT calibration_json FROM measurement_sets WHERE image_id = ? ORDER BY created_at DESC LIMIT 1").bind(row.image_id).first<{ calibration_json: string }>();
  const cal: CalibrationStatus = msRow ? JSON.parse(msRow.calibration_json) : { kind: "none" };
  const results = evaluate(MODULE_BY_ID[row.module].measurements, { view: row.view, pts: landmarksToPointMap(lms) }, cal);
  const rid = newId("RR", 10);
  const r = await db.prepare(
    "INSERT OR IGNORE INTO reliability_ratings (id, study_id, item_id, rater_email, round, landmarks_json, calibration_json, results_json, protocol_version) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(rid, id, itemId, user.email, round, JSON.stringify(lms), JSON.stringify(cal), JSON.stringify(results), PROTOCOL_VERSION).run();
  if (!r.meta.changes) throw new HttpError(409, `You have already rated this photo in round ${round}`);
  await audit(user.email, "reliability_rating", "reliability_study", id, { item: itemId, round });
  return Response.json({ id: rid }, { status: 201 });
});
