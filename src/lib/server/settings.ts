import "server-only";
import { env } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/settings";

export async function getSettings(): Promise<AppSettings> {
  await ensureClinicalSchema();
  const { results } = await env().DB.prepare("SELECT key, value FROM app_settings").all<{ key: string; value: string | null }>();
  const s: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of results) {
    if (r.key === "mode" && (r.value === "research" || r.value === "clinic")) s.mode = r.value;
    if (r.key === "ai_enabled") s.ai_enabled = r.value !== "false";
    if (r.key === "ethics_ref") s.ethics_ref = r.value ?? "";
    if (r.key === "institution") s.institution = r.value ?? "";
  }
  return s;
}
