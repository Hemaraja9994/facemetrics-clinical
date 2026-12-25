import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { consentFor } from "@/lib/server/consent";
import { isScope, isStatus } from "@/lib/consent";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireUser(req);
  const { id } = await params;
  const c = await consentFor(id);
  if (!c) throw new HttpError(404, "Subject not found");
  return Response.json(c);
});

/** Records one or more consent decisions. History is kept; the latest entry per scope counts. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const b = await readJson<{ entries: { scope: string; status: string; signed_on?: string; form_ref?: string; note?: string }[] }>(req);
  const entries = Array.isArray(b.entries) ? b.entries : [];
  if (!entries.length || entries.length > 4) throw new HttpError(400, "Nothing to record");
  for (const e of entries) {
    if (!isScope(e.scope) || !isStatus(e.status)) throw new HttpError(400, "Unknown consent type or status");
    if (e.signed_on && !/^\d{4}-\d{2}-\d{2}$/.test(e.signed_on)) throw new HttpError(400, "Date signed must be a date");
  }
  const before = await consentFor(id);
  if (!before) throw new HttpError(404, "Subject not found");
  const db = env().DB;
  const stmts = entries.map((e) => db.prepare("INSERT INTO photo_consents (id, subject_id, scope, status, signed_on, form_ref, note, recorded_by) VALUES (?,?,?,?,?,?,?,?)")
    .bind(newId("PC", 8), id, e.scope, e.status, e.signed_on || null, str(e.form_ref, 120), str(e.note, 1000), user.email));
  // Keep the subject's own yes/no columns in step, because photo upload and new sessions check them.
  const clin = entries.find((e) => e.scope === "clinical"), pub = entries.find((e) => e.scope === "publication"), res = entries.find((e) => e.scope === "research");
  if (clin) stmts.push(db.prepare("UPDATE subjects SET consent_photography = ?, consent_recorded_by = ?, consent_at = datetime('now') WHERE id = ?").bind(clin.status === "given" ? 1 : 0, user.email, id));
  if (pub) stmts.push(db.prepare("UPDATE subjects SET consent_publication = ?, consent_recorded_by = ?, consent_at = datetime('now') WHERE id = ?").bind(pub.status === "given" ? 1 : 0, user.email, id));
  if (res) stmts.push(db.prepare("UPDATE subjects SET consent_research = ?, consent_recorded_by = ?, consent_at = datetime('now') WHERE id = ?").bind(res.status === "given" ? 1 : 0, user.email, id));
  await db.batch(stmts);
  await audit(user.email, "record_consent", "subject", id, entries.map((e) => ({ scope: e.scope, status: e.status, signed_on: e.signed_on ?? null })));
  return Response.json(await consentFor(id), { status: 201 });
});
