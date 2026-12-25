import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

export const GET = handle(async (req: Request) => {
  await requireUser(req);
  const { results } = await env().DB.prepare(
    `SELECT s.id, s.age_years, s.sex, s.ancestry_region, s.consent_photography, s.consent_research, s.retention_until, s.created_at,
            (SELECT COUNT(*) FROM sessions x WHERE x.subject_id = s.id) AS session_count,
            (SELECT MAX(created_at) FROM sessions x WHERE x.subject_id = s.id) AS last_session,
            (SELECT GROUP_CONCAT(DISTINCT module) FROM sessions x WHERE x.subject_id = s.id) AS modules
     FROM subjects s WHERE s.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 500`).all();
  return Response.json(results);
});

interface NewSubject {
  age_years?: number; sex?: string; ancestry_region?: string; family_origin_region?: string; skin_tone?: string;
  previous_surgery?: string; trauma?: string; medical_history?: string;
  consent_photography?: boolean; consent_research?: boolean; consent_publication?: boolean; retention_years?: number;
  consent_language?: string; guardian_name?: string; guardian_relation?: string; guardian_consent?: boolean;
}

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  const b = await readJson<NewSubject>(req);
  if (!b.consent_photography) throw new HttpError(400, "Photography consent must be recorded before registering a subject");
  if (b.age_years !== undefined && (!Number.isInteger(b.age_years) || b.age_years < 0 || b.age_years > 120)) throw new HttpError(400, "Invalid age");
  if (b.sex && !["M", "F", "other", "unspecified"].includes(b.sex)) throw new HttpError(400, "Invalid sex");
  if (b.age_years !== undefined && b.age_years < 18) {
    if (!b.guardian_consent || !str(b.guardian_name, 120) || !str(b.guardian_relation, 80)) {
      throw new HttpError(400, "Parent or guardian consent is required when the subject is under 18");
    }
  }
  await ensureClinicalSchema();
  const id = newId("FM", 6);
  const years = b.retention_years ?? Math.round(Number(env().RETENTION_DAYS_DEFAULT || 3650) / 365);
  const retention = new Date(Date.now() + years * 365.25 * 864e5).toISOString().slice(0, 10);
  await env().DB.prepare(
    `INSERT INTO subjects (id, age_years, sex, ancestry_region, family_origin_region, skin_tone, previous_surgery, trauma, medical_history,
      consent_photography, consent_research, consent_publication, consent_recorded_by, consent_at, retention_until, created_by,
      consent_language, guardian_name, guardian_relation, guardian_consent)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),?,?,?,?,?,?)`)
    .bind(id, b.age_years ?? null, b.sex ?? "unspecified", str(b.ancestry_region, 200), str(b.family_origin_region, 200), str(b.skin_tone, 50),
      str(b.previous_surgery), str(b.trauma), str(b.medical_history), 1, b.consent_research ? 1 : 0, b.consent_publication ? 1 : 0,
      user.email, retention, user.email, str(b.consent_language, 20), str(b.guardian_name, 120), str(b.guardian_relation, 80), b.guardian_consent ? 1 : 0).run();
  if (b.consent_research) {
    await env().DB.prepare("INSERT INTO photo_consents (id, subject_id, scope, status, recorded_by) VALUES (?,?,?,?,?)")
      .bind(newId("PC", 8), id, "research", "given", user.email).run();
  }
  await audit(user.email, "create", "subject", id, { consent_research: !!b.consent_research, consent_publication: !!b.consent_publication, retention, consent_language: b.consent_language ?? null });
  return Response.json({ id }, { status: 201 });
});
