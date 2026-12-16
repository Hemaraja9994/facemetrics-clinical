import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { computeSymmetry, type SymmetrySession } from "@/lib/progress/symmetry";
import type { Landmark, Point } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

interface Row { session_id: string; timepoint: string; days_from_surgery: number | null; created_at: string; image_id: string; width: number; height: number; source: string; landmarks_json: string }

/**
 * Left–right symmetry of the latest frontal photo of each session, from its latest landmark set
 * (a clinician-checked set wins over the automatic one). Values are % of intercanthal width.
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  const { id } = await params;
  const db = env().DB;
  const subject = await db.prepare("SELECT id FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(id).first();
  if (!subject) throw new HttpError(404, "Subject not found");
  const { results } = await db.prepare(
    `SELECT s.id AS session_id, s.timepoint, s.days_from_surgery, s.created_at, i.id AS image_id, i.width, i.height, l.source, l.landmarks_json
     FROM sessions s
     JOIN images i ON i.id = (SELECT x.id FROM images x WHERE x.session_id = s.id AND x.view = 'frontal' AND x.deleted_at IS NULL ORDER BY x.captured_at DESC LIMIT 1)
     JOIN landmark_sets l ON l.id = (SELECT y.id FROM landmark_sets y WHERE y.image_id = i.id ORDER BY (y.source = 'clinician') DESC, y.created_at DESC LIMIT 1)
     WHERE s.subject_id = ? ORDER BY s.created_at`).bind(id).all<Row>();
  const sessions: SymmetrySession[] = [];
  for (const r of results) {
    let lms: Landmark[] = [];
    try { lms = JSON.parse(r.landmarks_json); } catch { continue; }
    const pts: Record<string, Point> = {};
    for (const l of lms) if (l && typeof l.x === "number" && typeof l.y === "number" && l.visibility !== "occluded") pts[l.id] = { x: l.x, y: l.y };
    const result = computeSymmetry(pts);
    if (!result) continue;
    sessions.push({ session_id: r.session_id, timepoint: r.timepoint, days_from_surgery: r.days_from_surgery, date: r.created_at, image_id: r.image_id, width: r.width, height: r.height, checked: r.source === "clinician", result });
  }
  return Response.json({ sessions });
});
