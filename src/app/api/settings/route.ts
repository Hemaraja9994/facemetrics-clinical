import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { getSettings } from "@/lib/server/settings";
import { aiAvailable } from "@/lib/server/ai";
import type { AppSettings } from "@/lib/settings";
import { isLocaleId, presetFor } from "@/lib/locale";

export const GET = handle(async (req: Request) => {
  await requireUser(req);
  const s = await getSettings();
  return Response.json({ ...s, ai_available: aiAvailable() });
});

export const PUT = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin"]);
  const b = await readJson<Partial<AppSettings>>(req);
  const rows: [string, string][] = [];
  if (b.mode !== undefined) { if (b.mode !== "research" && b.mode !== "clinic") throw new HttpError(400, "Unknown mode"); rows.push(["mode", b.mode]); }
  if (b.ai_enabled !== undefined) rows.push(["ai_enabled", b.ai_enabled ? "true" : "false"]);
  if (b.study_target_n !== undefined) {
    if (!Number.isInteger(b.study_target_n) || b.study_target_n < 0 || b.study_target_n > 100000) throw new HttpError(400, "Target must be a whole number");
    rows.push(["study_target_n", String(b.study_target_n)]);
  }
  for (const k of ["ethics_ref", "institution", "clinic_name", "lead_clinician", "clinic_contact", "report_footer"] as const) {
    const v = b[k];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > 300) throw new HttpError(400, "Text too long");
    rows.push([k, v.trim()]);
  }
  if (b.clinic_logo !== undefined) {
    if (typeof b.clinic_logo !== "string" || b.clinic_logo.length > 80_000) throw new HttpError(400, "Logo is too large");
    if (b.clinic_logo && !b.clinic_logo.startsWith("data:image/")) throw new HttpError(400, "Logo must be an image");
    rows.push(["clinic_logo", b.clinic_logo]);
  }
  if (b.locale !== undefined) {
    if (!isLocaleId(b.locale)) throw new HttpError(400, "Unknown locale");
    rows.push(["locale", b.locale]);
    rows.push(["time_zone", presetFor(b.locale).timeZone]);
  }
  if (b.idle_minutes !== undefined) {
    if (b.idle_minutes !== 15 && b.idle_minutes !== 30) throw new HttpError(400, "Idle timeout must be 15 or 30 minutes");
    rows.push(["idle_minutes", String(b.idle_minutes)]);
  }
  if (b.photo_storage !== undefined) {
    if (b.photo_storage !== "cloud" && b.photo_storage !== "local") throw new HttpError(400, "Unknown photo storage");
    rows.push(["photo_storage", b.photo_storage]);
  }
  await getSettings(); // makes sure the table exists
  const db = env().DB;
  if (rows.length) await db.batch(rows.map(([k, v]) => db.prepare(
    "INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES (?,?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(k, v, user.email)));
  await audit(user.email, "update_settings", "settings", "app", Object.fromEntries(rows));
  return Response.json({ ...(await getSettings()), ai_available: aiAvailable() });
});
