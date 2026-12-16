import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { isPromId, PROMS, scoreProm } from "@/lib/proms";

type Ctx = { params: Promise<{ id: string }> };

export interface PromRow { id: string; instrument: string; answers: Record<string, number>; score: number; completed_by: string; language: string | null; entered_by: string; created_at: string }

/** All questionnaire entries for this session, oldest first (the latest per instrument counts). */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const { results } = await env().DB.prepare(
    "SELECT id, instrument, answers_json, score, completed_by, language, entered_by, created_at FROM prom_responses WHERE session_id = ? AND deleted_at IS NULL ORDER BY created_at, id")
    .bind(id).all<{ id: string; instrument: string; answers_json: string; score: number; completed_by: string; language: string | null; entered_by: string; created_at: string }>();
  return Response.json({ responses: results.map(({ answers_json, ...r }) => ({ ...r, answers: JSON.parse(answers_json) })) });
});

/** Records one completed questionnaire. Every item must be answered; the score is worked out here. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  await ensureClinicalSchema();
  const { id } = await params;
  const b = await readJson<{ instrument: string; answers: Record<string, number>; completed_by?: string; language?: string }>(req);
  if (!isPromId(b.instrument)) throw new HttpError(400, "Unknown questionnaire");
  const def = PROMS[b.instrument];
  const answers: Record<string, number> = {};
  for (const it of def.items) answers[it.key] = Number(b.answers?.[it.key]);
  const score = scoreProm(def.id, answers);
  if (score === null) throw new HttpError(400, "Answer every question before saving");
  const completedBy = b.completed_by === "clinician_read_aloud" ? "clinician_read_aloud" : "patient";
  const db = env().DB;
  const s = await db.prepare("SELECT subject_id FROM sessions WHERE id = ?").bind(id).first<{ subject_id: string }>();
  if (!s) throw new HttpError(404, "Session not found");
  const pid = newId("PR", 8);
  await db.prepare("INSERT INTO prom_responses (id, session_id, subject_id, instrument, answers_json, score, completed_by, language, entered_by) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(pid, id, s.subject_id, def.id, JSON.stringify(answers), score, completedBy, str(b.language, 40), user.email).run();
  await audit(user.email, "record_prom", "session", id, { instrument: def.id, score });
  return Response.json({ id: pid, score }, { status: 201 });
});
