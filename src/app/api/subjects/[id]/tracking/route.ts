import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import type { MeasurementResult } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export interface TrackingPoint { session_id: string; timepoint: string; days_from_surgery: number | null; date: string; module: string; view: string; value: number; unit: string }
export interface TrackingSeries { id: string; name: string; unit: string; points: TrackingPoint[] }

/** Measurements across all of a subject's sessions, latest measurement set per photo, plus monitoring entries. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const db = env().DB;
  const subject = await db.prepare("SELECT id FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(id).first();
  if (!subject) throw new HttpError(404, "Subject not found");
  const { results } = await db.prepare(
    `SELECT s.id AS session_id, s.timepoint, s.days_from_surgery, s.module, i.view, i.captured_at, m.results_json
     FROM sessions s JOIN images i ON i.session_id = s.id AND i.deleted_at IS NULL
     JOIN measurement_sets m ON m.image_id = i.id AND m.created_at = (SELECT MAX(created_at) FROM measurement_sets x WHERE x.image_id = i.id)
     WHERE s.subject_id = ? ORDER BY i.captured_at`).bind(id)
    .all<{ session_id: string; timepoint: string; days_from_surgery: number | null; module: string; view: string; captured_at: string; results_json: string }>();
  const series = new Map<string, TrackingSeries>();
  for (const r of results) {
    let ms: MeasurementResult[] = [];
    try { ms = JSON.parse(r.results_json); } catch { continue; }
    for (const m of ms) {
      if (m.value === null || !Number.isFinite(m.value)) continue;
      const key = `${m.id}|${m.unit}`;
      if (!series.has(key)) series.set(key, { id: m.id, name: m.name, unit: m.unit, points: [] });
      const pts = series.get(key)!.points;
      const p = { session_id: r.session_id, timepoint: r.timepoint, days_from_surgery: r.days_from_surgery, date: r.captured_at, module: r.module, view: r.view, value: m.value, unit: m.unit };
      const same = pts.findIndex((x) => x.session_id === r.session_id);
      if (same >= 0) pts[same] = p; else pts.push(p); // one value per session: the latest photo wins
    }
  }
  const { results: mon } = await db.prepare(
    "SELECT id, data_json, created_by, created_at FROM clinical_records WHERE subject_id = ? AND kind = 'monitoring' AND deleted_at IS NULL ORDER BY created_at")
    .bind(id).all<{ id: string; data_json: string; created_by: string; created_at: string }>();
  const { results: pr } = await db.prepare(
    `SELECT p.instrument, p.score, p.session_id, p.created_at, s.timepoint, s.days_from_surgery,
       COALESCE((SELECT MIN(captured_at) FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL), s.created_at) AS session_date
     FROM prom_responses p JOIN sessions s ON s.id = p.session_id
     WHERE p.subject_id = ? AND p.deleted_at IS NULL ORDER BY p.created_at, p.id`).bind(id)
    .all<{ instrument: string; score: number; session_id: string; created_at: string; timepoint: string; days_from_surgery: number | null; session_date: string }>();
  // One score per questionnaire per session: the latest entry wins.
  const proms: Record<string, { session_id: string; timepoint: string; days_from_surgery: number | null; date: string; session_date: string; score: number }[]> = {};
  for (const r of pr) {
    const list = (proms[r.instrument] ??= []);
    const p = { session_id: r.session_id, timepoint: r.timepoint, days_from_surgery: r.days_from_surgery, date: r.created_at, session_date: r.session_date, score: r.score };
    const same = list.findIndex((x) => x.session_id === r.session_id);
    if (same >= 0) list.splice(same, 1);
    list.push(p);
  }
  // Show each questionnaire in the order the sessions happened, not the order the answers were typed in.
  for (const list of Object.values(proms)) list.sort((a, b) => a.session_date.localeCompare(b.session_date));
  return Response.json({
    proms,
    measurements: [...series.values()].sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name)),
    monitoring: mon.map((m) => ({ id: m.id, data: JSON.parse(m.data_json), created_by: m.created_by, created_at: m.created_at })),
  });
});
