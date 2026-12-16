import { env, handle, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

/** What needs attention: follow-ups due, reports waiting for sign-off, sessions without an assessment. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const db = env().DB;
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // India date
  const soon = new Date(Date.now() + 5.5 * 3600_000 + 14 * 86400_000).toISOString().slice(0, 10);
  const [followRecs, followMon, unsigned, unassessed, modules, activity] = await Promise.all([
    db.prepare(
      `SELECT r.subject_id, r.session_id, json_extract(r.data_json, '$.follow_up_date') AS due, s.module, 'Follow-up from recommendations' AS source
       FROM clinical_records r JOIN sessions s ON s.id = r.session_id JOIN subjects p ON p.id = r.subject_id AND p.deleted_at IS NULL
       WHERE r.kind = 'recommendations' AND r.deleted_at IS NULL
         AND r.rowid = (SELECT MAX(x.rowid) FROM clinical_records x WHERE x.session_id = r.session_id AND x.kind = 'recommendations' AND x.deleted_at IS NULL)
         AND json_extract(r.data_json, '$.follow_up_date') IS NOT NULL AND json_extract(r.data_json, '$.follow_up_date') <= ?`).bind(soon).all(),
    db.prepare(
      `SELECT r.subject_id, NULL AS session_id, json_extract(r.data_json, '$.next_review') AS due, NULL AS module, 'Next review from follow-up' AS source
       FROM clinical_records r JOIN subjects p ON p.id = r.subject_id AND p.deleted_at IS NULL
       WHERE r.kind = 'monitoring' AND r.deleted_at IS NULL
         AND r.rowid = (SELECT MAX(x.rowid) FROM clinical_records x WHERE x.subject_id = r.subject_id AND x.kind = 'monitoring' AND x.deleted_at IS NULL)
         AND json_extract(r.data_json, '$.next_review') IS NOT NULL AND json_extract(r.data_json, '$.next_review') <= ?`).bind(soon).all(),
    db.prepare(
      `SELECT s.id AS session_id, s.subject_id, s.module, s.timepoint, MAX(r.created_at) AS assessed_at
       FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL
       JOIN clinical_records r ON r.session_id = s.id AND r.kind = 'assessment' AND r.deleted_at IS NULL
       WHERE NOT EXISTS (SELECT 1 FROM signoffs g WHERE g.session_id = s.id AND g.revoked_at IS NULL AND g.signed_at >= r.created_at)
       GROUP BY s.id ORDER BY assessed_at DESC LIMIT 8`).all(),
    db.prepare(
      `SELECT s.id AS session_id, s.subject_id, s.module, s.timepoint, s.created_at
       FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL
       WHERE EXISTS (SELECT 1 FROM images i WHERE i.session_id = s.id AND i.deleted_at IS NULL)
         AND NOT EXISTS (SELECT 1 FROM clinical_records r WHERE r.session_id = s.id AND r.kind = 'assessment' AND r.deleted_at IS NULL)
       ORDER BY s.created_at DESC LIMIT 8`).all(),
    db.prepare("SELECT s.module, COUNT(*) AS n FROM sessions s JOIN subjects p ON p.id = s.subject_id AND p.deleted_at IS NULL GROUP BY s.module ORDER BY n DESC").all(),
    user.role === "admin"
      ? db.prepare("SELECT at, actor, action, entity_type, entity_id FROM audit_log ORDER BY id DESC LIMIT 8").all()
      : Promise.resolve({ results: [] }),
  ]);
  const followUps = [...followRecs.results, ...followMon.results]
    .map((f) => {
      const row = f as Record<string, unknown> & { due: string };
      return { ...row, overdue: String(row.due) < today };
    })
    .sort((a, b) => String(a.due).localeCompare(String(b.due)));
  return Response.json({ today, follow_ups: followUps, unsigned: unsigned.results, unassessed: unassessed.results, modules: modules.results, activity: activity.results });
});
