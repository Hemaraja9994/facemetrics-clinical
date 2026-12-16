import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { getSettings } from "@/lib/server/settings";
import { aiAvailable } from "@/lib/server/ai";
import type { AppSettings } from "@/lib/settings";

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
  for (const k of ["ethics_ref", "institution"] as const) {
    const v = b[k];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > 300) throw new HttpError(400, "Text too long");
    rows.push([k, v.trim()]);
  }
  await getSettings(); // makes sure the table exists
  const db = env().DB;
  if (rows.length) await db.batch(rows.map(([k, v]) => db.prepare(
    "INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES (?,?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(k, v, user.email)));
  await audit(user.email, "update_settings", "settings", "app", Object.fromEntries(rows));
  return Response.json({ ...(await getSettings()), ai_available: aiAvailable() });
});
