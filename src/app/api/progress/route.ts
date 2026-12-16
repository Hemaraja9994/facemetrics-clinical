import { env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import type { ProgressImage, SessionProgressRow } from "@/lib/progress/journey";
import type { ModuleId, ViewId } from "@/lib/types";

interface SessRow { id: string; subject_id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; created_at: string; created_by: string; assessed: number; signed: number }
interface ImgRow { id: string; session_id: string; view: ViewId; checked: number }

/**
 * Progress of sessions through the clinical workflow, for the journey bar, completion rings and the
 * Continue card. ?subject=ID gives one subject (with case-history status); without it, the most recent sessions.
 * A photo counts as checked once a clinician has saved landmarks or measurements after the automatic first pass.
 */
export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const db = env().DB;
  const subject = new URL(req.url).searchParams.get("subject");
  if (subject !== null && !/^[A-Za-z0-9-]{1,40}$/.test(subject)) throw new HttpError(400, "Invalid subject ID");

  const where = subject ? "s.subject_id = ?" : "1 = 1";
  const sessQ = db.prepare(
    `SELECT s.id, s.subject_id, s.module, s.timepoint, s.days_from_surgery, s.created_at, s.created_by,
       EXISTS (SELECT 1 FROM clinical_records r WHERE r.session_id = s.id AND r.kind = 'assessment' AND r.deleted_at IS NULL) AS assessed,
       EXISTS (SELECT 1 FROM signoffs g WHERE g.session_id = s.id AND g.revoked_at IS NULL
         AND g.signed_at >= COALESCE((SELECT MAX(r.created_at) FROM clinical_records r WHERE r.session_id = s.id AND r.kind = 'assessment' AND r.deleted_at IS NULL), '')) AS signed
     FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL
     WHERE ${where} ORDER BY s.created_at DESC LIMIT ${subject ? 200 : 60}`);
  const { results: sessions } = await (subject ? sessQ.bind(subject) : sessQ).all<SessRow>();
  if (subject && !sessions.length) {
    const exists = await db.prepare("SELECT id FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(subject).first();
    if (!exists) throw new HttpError(404, "Subject not found");
  }

  const ids = sessions.map((s) => s.id);
  const images: ImgRow[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const { results } = await db.prepare(
      `SELECT i.id, i.session_id, i.view,
         (EXISTS (SELECT 1 FROM landmark_sets l WHERE l.image_id = i.id AND l.source = 'clinician')
          OR (SELECT COUNT(*) FROM measurement_sets m WHERE m.image_id = i.id) >= 2
          OR ((SELECT COUNT(*) FROM measurement_sets m WHERE m.image_id = i.id) >= 1
              AND NOT EXISTS (SELECT 1 FROM landmark_sets l WHERE l.image_id = i.id AND l.source = 'auto'))) AS checked
       FROM images i WHERE i.deleted_at IS NULL AND i.session_id IN (${chunk.map(() => "?").join(",")}) ORDER BY i.captured_at`).bind(...chunk).all<ImgRow>();
    images.push(...results);
  }
  const bySession = new Map<string, ProgressImage[]>();
  for (const im of images) bySession.set(im.session_id, [...(bySession.get(im.session_id) ?? []), { id: im.id, view: im.view, checked: !!im.checked }]);

  const rows: SessionProgressRow[] = sessions.map((s) => ({
    id: s.id, subject_id: s.subject_id, module: s.module, timepoint: s.timepoint, days_from_surgery: s.days_from_surgery,
    created_at: s.created_at, created_by: s.created_by, images: bySession.get(s.id) ?? [], assessed: !!s.assessed, signed: !!s.signed,
  }));

  if (!subject) return Response.json({ sessions: rows });
  const history = await db.prepare("SELECT 1 FROM clinical_records WHERE subject_id = ? AND kind = 'case_history' AND deleted_at IS NULL LIMIT 1").bind(subject).first();
  return Response.json({ subject_id: subject, case_history: !!history, sessions: rows });
});
