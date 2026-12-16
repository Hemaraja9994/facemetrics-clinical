import { audit, env, handle, HttpError, newId, readJson, requireUser } from "@/lib/server/context";
import { evaluate, landmarksToPointMap, PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import type { CalibrationStatus, Landmark, ModuleId, ViewId } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Measurements are (re)computed ON THE SERVER from the stored landmark set, so
 * saved values always match the coordinates and protocol version.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  const { id } = await params;
  const b = await readJson<{ landmark_set_id: string; calibration: CalibrationStatus }>(req);
  const db = env().DB;
  const row = await db.prepare(
    "SELECT ls.landmarks_json, i.view, s.module FROM landmark_sets ls JOIN images i ON i.id = ls.image_id JOIN sessions s ON s.id = i.session_id WHERE ls.id = ? AND ls.image_id = ?")
    .bind(b.landmark_set_id, id).first<{ landmarks_json: string; view: ViewId; module: ModuleId }>();
  if (!row) throw new HttpError(404, "Landmark set not found");
  const cal = validateCalibration(b.calibration);
  const mod = MODULE_BY_ID[row.module];
  const results = evaluate(mod.measurements, { view: row.view, pts: landmarksToPointMap(JSON.parse(row.landmarks_json) as Landmark[]) }, cal);
  const mid = newId("MS", 10);
  await db.prepare("INSERT INTO measurement_sets (id, image_id, landmark_set_id, module, protocol_version, calibration_json, results_json, created_by) VALUES (?,?,?,?,?,?,?,?)")
    .bind(mid, id, b.landmark_set_id, row.module, PROTOCOL_VERSION, JSON.stringify(cal), JSON.stringify(results), user.email).run();
  await audit(user.email, "compute_measurements", "image", id, { measurement_set: mid, calibration: cal.kind });
  return Response.json({ id: mid, results }, { status: 201 });
});

function validateCalibration(c: CalibrationStatus | undefined): CalibrationStatus {
  if (!c || c.kind === "none") return { kind: "none" };
  if (c.kind === "scale_reference") {
    const px = Math.hypot(c.p1.x - c.p2.x, c.p1.y - c.p2.y);
    if (!(px > 10) || !(c.knownMm > 0 && c.knownMm < 500)) throw new HttpError(400, "Invalid scale reference");
    const method = c.method === "card" ? "card" : "manual";
    const tiltPct = method === "card" && Number.isFinite(c.tiltPct) ? Math.round(Number(c.tiltPct) * 10) / 10 : undefined;
    const markers = method === "card" && Array.isArray(c.markers) ? c.markers.slice(0, 3).filter((m) => Number.isFinite(m?.x) && Number.isFinite(m?.y)).map((m) => ({ x: m.x, y: m.y })) : undefined;
    return { kind: "scale_reference", p1: c.p1, p2: c.p2, knownMm: c.knownMm, mmPerPx: c.knownMm / px, note: typeof c.note === "string" ? c.note.slice(0, 200) : undefined, method, tiltPct, markers };
  }
  throw new HttpError(400, "Unknown calibration type");
}
