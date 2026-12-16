import { DRAFT_KEYS, wordOverlap } from "@/lib/ai";
import { audit, env, handle, requireUser } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // stop spreadsheets running formulas
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Admin-only CSV: each AI draft next to the clinician's final assessment for the same session. Pseudonymous IDs only. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin"]);
  await ensureClinicalSchema();
  const db = env().DB;
  const { results } = await db.prepare(
    `SELECT d.id, d.session_id, s.subject_id, s.module, s.timepoint, d.model, d.mode, d.created_by, d.created_at, d.output_json, d.accepted_record_id,
       (SELECT data_json FROM clinical_records r WHERE r.session_id = d.session_id AND r.kind = 'assessment' AND r.deleted_at IS NULL ORDER BY r.created_at DESC, r.rowid DESC LIMIT 1) AS final_json,
       (SELECT created_by FROM clinical_records r WHERE r.session_id = d.session_id AND r.kind = 'assessment' AND r.deleted_at IS NULL ORDER BY r.created_at DESC, r.rowid DESC LIMIT 1) AS final_by,
       (SELECT COUNT(*) FROM signoffs g WHERE g.session_id = d.session_id AND g.revoked_at IS NULL) AS signoffs
     FROM ai_drafts d JOIN sessions s ON s.id = d.session_id ORDER BY d.created_at`).all<Record<string, string | number | null>>();
  const head = ["draft_id", "session_id", "subject_pseudonym", "module", "timepoint", "model", "mode", "drafted_by", "drafted_at_utc", "accepted_into_record", "final_by", "signoffs",
    ...DRAFT_KEYS.flatMap((k) => [`ai_${k}`, `final_${k}`, `overlap_${k}`])];
  const rows = results.map((r) => {
    const ai = JSON.parse(String(r.output_json ?? "{}")) as Record<string, string>;
    const fin = r.final_json ? (JSON.parse(String(r.final_json)) as Record<string, string>) : {};
    return [r.id, r.session_id, r.subject_id, r.module, r.timepoint, r.model, r.mode, r.created_by, r.created_at, r.accepted_record_id ?? "", r.final_by ?? "", r.signoffs,
      ...DRAFT_KEYS.flatMap((k) => { const o = wordOverlap(ai[k] ?? "", fin[k] ?? ""); return [ai[k] ?? "", fin[k] ?? "", o === null ? "" : o.toFixed(2)]; })];
  });
  await audit(user.email, "export_ai_drafts", "settings", "app", { rows: rows.length });
  const csv = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="facemetrics-ai-drafts-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" } });
});
