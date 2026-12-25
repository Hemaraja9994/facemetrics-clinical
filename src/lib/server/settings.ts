import "server-only";
import { env } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/settings";
import { isLocaleId } from "@/lib/locale";

export async function getSettings(): Promise<AppSettings> {
  await ensureClinicalSchema();
  const { results } = await env().DB.prepare("SELECT key, value FROM app_settings").all<{ key: string; value: string | null }>();
  const s: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of results) {
    if (r.key === "mode" && (r.value === "research" || r.value === "clinic")) s.mode = r.value;
    if (r.key === "ai_enabled") s.ai_enabled = r.value !== "false";
    if (r.key === "ethics_ref") s.ethics_ref = r.value ?? "";
    if (r.key === "institution") s.institution = r.value ?? "";
    if (r.key === "study_target_n") { const n = Number(r.value); if (Number.isInteger(n) && n >= 0) s.study_target_n = n; }
    if (r.key === "clinic_name") s.clinic_name = r.value || DEFAULT_SETTINGS.clinic_name;
    if (r.key === "lead_clinician") s.lead_clinician = r.value ?? "";
    if (r.key === "clinic_logo") s.clinic_logo = r.value ?? "";
    if (r.key === "clinic_contact") s.clinic_contact = r.value ?? "";
    if (r.key === "report_footer") s.report_footer = r.value ?? "";
    if (r.key === "locale" && isLocaleId(r.value)) s.locale = r.value;
    if (r.key === "time_zone" && r.value) s.time_zone = r.value;
    if (r.key === "idle_minutes") { const n = Number(r.value); if (n === 15 || n === 30) s.idle_minutes = n; }
    if (r.key === "photo_storage" && (r.value === "cloud" || r.value === "local")) s.photo_storage = r.value;
  }
  return s;
}
