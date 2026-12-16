import { env, handle, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { getSettings } from "@/lib/server/settings";
import type { StudySessionRow } from "@/lib/progress/study";

/**
 * Study cockpit data: enrolment against the planned target, sessions per subject for the follow-up matrix,
 * enrolment by month, sessions per module, and rating progress of each reliability study.
 */
export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const db = env().DB;
  const settings = await getSettings();
  const [counts, months, sessions, modules, rel] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS total, SUM(consent_research) AS research FROM subjects WHERE deleted_at IS NULL").first<{ total: number; research: number | null }>(),
    db.prepare("SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS n FROM subjects WHERE deleted_at IS NULL GROUP BY month ORDER BY month").all<{ month: string; n: number }>(),
    db.prepare(
      `SELECT s.subject_id, s.id AS session_id, s.timepoint, s.days_from_surgery, s.created_at,
         (SELECT COUNT(*) FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL) AS images,
         EXISTS (SELECT 1 FROM signoffs g WHERE g.session_id = s.id AND g.revoked_at IS NULL) AS signed
       FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL
       WHERE s.subject_id IN (SELECT id FROM subjects WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 300)
       ORDER BY s.created_at`).all<StudySessionRow>(),
    db.prepare("SELECT s.module, COUNT(DISTINCT s.subject_id) AS subjects, COUNT(*) AS sessions FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL GROUP BY s.module ORDER BY subjects DESC").all<{ module: string; subjects: number; sessions: number }>(),
    db.prepare(
      `SELECT r.id, r.name, r.module, r.view, r.closed_at,
         (SELECT COUNT(*) FROM reliability_items i WHERE i.study_id = r.id) AS items,
         (SELECT COUNT(DISTINCT rater_email) FROM reliability_ratings g WHERE g.study_id = r.id) AS raters,
         (SELECT COUNT(*) FROM reliability_ratings g WHERE g.study_id = r.id) AS ratings
       FROM reliability_studies r ORDER BY r.created_at DESC LIMIT 12`).all<{ id: string; name: string; module: string; view: string; closed_at: string | null; items: number; raters: number; ratings: number }>()
      .catch(() => ({ results: [] as { id: string; name: string; module: string; view: string; closed_at: string | null; items: number; raters: number; ratings: number }[] })),
  ]);
  return Response.json({
    target: settings.study_target_n,
    mode: settings.mode,
    subjects: counts?.total ?? 0,
    research_consent: counts?.research ?? 0,
    months: months.results,
    sessions: sessions.results,
    modules: modules.results,
    reliability: rel.results,
  });
});
