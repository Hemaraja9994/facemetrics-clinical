import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { QUALITY_VERSION } from "@/lib/quality/gates";
import { REFERENCE_VERSION } from "@/lib/reference/india";
import type { MeasurementResult } from "@/lib/types";

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Study-wide de-identified CSV: research-consented subjects only. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const db = env().DB;
  const { results: subjects } = await db.prepare(
    "SELECT id, age_years, sex, ancestry_region, skin_tone FROM subjects WHERE deleted_at IS NULL AND consent_research = 1 ORDER BY id")
    .all<{ id: string; age_years: number | null; sex: string; ancestry_region: string | null; skin_tone: string | null }>();
  if (!subjects.length) throw new HttpError(404, "No subjects with active research consent");

  const header = [
    "subject_id", "age_years", "sex", "ancestry_region", "skin_tone",
    "session_id", "module", "timepoint", "days_from_surgery", "session_date",
    "view", "measurement_id", "measurement_name", "value", "unit",
    "prom_instrument", "prom_score",
    "protocol_version", "mapping_version", "quality_version", "reference_version", "app_schema",
  ];
  const lines = [header.join(",")];
  const stamp = [PROTOCOL_VERSION, MAPPING_VERSION, QUALITY_VERSION, REFERENCE_VERSION, "fm-schema-0010"];

  for (const sub of subjects) {
    const { results: sessions } = await db.prepare("SELECT id, module, timepoint, days_from_surgery, created_at FROM sessions WHERE subject_id = ? ORDER BY created_at")
      .bind(sub.id).all<{ id: string; module: string; timepoint: string; days_from_surgery: number | null; created_at: string }>();
    for (const sess of sessions) {
      const { results: images } = await db.prepare("SELECT id, view FROM images WHERE session_id = ? AND deleted_at IS NULL").bind(sess.id).all<{ id: string; view: string }>();
      const { results: proms } = await db.prepare(
        `SELECT instrument, score FROM prom_responses p WHERE session_id = ? AND deleted_at IS NULL
         AND created_at = (SELECT MAX(created_at) FROM prom_responses x WHERE x.session_id = p.session_id AND x.instrument = p.instrument AND x.deleted_at IS NULL)`)
        .bind(sess.id).all<{ instrument: string; score: number }>();
      let wrote = false;
      for (const img of images) {
        const ms = await db.prepare("SELECT results_json FROM measurement_sets WHERE image_id = ? ORDER BY created_at DESC LIMIT 1")
          .bind(img.id).first<{ results_json: string }>();
        if (!ms) continue;
        let results: MeasurementResult[] = [];
        try { results = JSON.parse(ms.results_json); } catch { continue; }
        for (const m of results) {
          if (m.value === null) continue;
          lines.push([
            sub.id, sub.age_years, sub.sex, sub.ancestry_region, sub.skin_tone,
            sess.id, sess.module, sess.timepoint, sess.days_from_surgery, sess.created_at,
            img.view, m.id, m.name, m.value, m.unit, "", "", ...stamp,
          ].map(csvEscape).join(","));
          wrote = true;
        }
      }
      for (const p of proms) {
        lines.push([
          sub.id, sub.age_years, sub.sex, sub.ancestry_region, sub.skin_tone,
          sess.id, sess.module, sess.timepoint, sess.days_from_surgery, sess.created_at,
          "", "", "", "", "", p.instrument, p.score, ...stamp,
        ].map(csvEscape).join(","));
        wrote = true;
      }
      if (!wrote) {
        lines.push([
          sub.id, sub.age_years, sub.sex, sub.ancestry_region, sub.skin_tone,
          sess.id, sess.module, sess.timepoint, sess.days_from_surgery, sess.created_at,
          "", "", "", "", "", "", "", ...stamp,
        ].map(csvEscape).join(","));
      }
    }
  }
  await audit(user.email, "export_study_csv", "study", "all", { subjects: subjects.length, rows: lines.length - 1 });
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="facemetrics-study-deidentified.csv"` },
  });
});
