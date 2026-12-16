import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { verifyPassword } from "@/lib/server/auth";
import { reportHash, sessionReportContent } from "@/lib/server/report";
import { SIGN_STATEMENT } from "@/lib/report";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Clinician sign-off. The clinician re-enters their own password and ticks the statement themselves;
 * the signature records their name, role, registration number, the time, and a hash of the report as signed.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const b = await readJson<{ password?: string; confirm?: boolean }>(req);
  if (b.confirm !== true) throw new HttpError(400, "Please tick the statement to sign");
  const e = env();
  const u = await e.DB.prepare("SELECT password_hash, password_salt FROM users WHERE email = ?").bind(user.email).first<{ password_hash: string | null; password_salt: string | null }>();
  const devNoPassword = e.ALLOW_DEV_AUTH === "true" && !u?.password_hash;
  if (!devNoPassword && (!u?.password_hash || !u.password_salt || !(await verifyPassword(String(b.password ?? ""), u.password_hash, u.password_salt)))) {
    await audit(user.email, "signoff_failed", "session", id);
    throw new HttpError(400, "Password is incorrect");
  }
  const content = await sessionReportContent(id);
  if (!content.assessment) throw new HttpError(400, "Add the clinical assessment before signing");
  const hash = await reportHash(content);
  const profile = await e.DB.prepare("SELECT full_name, designation, registration_no FROM clinician_profiles WHERE email = ?").bind(user.email)
    .first<{ full_name: string | null; designation: string | null; registration_no: string | null }>();
  const name = profile?.full_name || user.displayName;
  if (!name) throw new HttpError(400, "Add your full name on the Account page before signing");
  const already = await e.DB.prepare("SELECT id FROM signoffs WHERE session_id = ? AND signer_email = ? AND report_hash = ? AND revoked_at IS NULL").bind(id, user.email, hash).first();
  if (already) throw new HttpError(409, "You have already signed this version of the report");
  const sid = newId("SG", 10);
  await e.DB.prepare(
    `INSERT INTO signoffs (id, session_id, report_hash, signer_email, signer_name, signer_role, designation, registration_no, statement, signed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`)
    .bind(sid, id, hash, user.email, name, user.role, profile?.designation ?? null, profile?.registration_no ?? null, SIGN_STATEMENT).run();
  await audit(user.email, "signoff", "session", id, { signoff: sid, report_hash: hash });
  return Response.json({ id: sid, report_hash: hash }, { status: 201 });
});

/** Withdraw a signature (the signer or an admin), with a reason. The record is kept. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const { id } = await params;
  const b = await readJson<{ signoff_id?: string; reason?: string }>(req);
  const reason = str(b.reason, 500);
  if (!reason) throw new HttpError(400, "Give a reason for withdrawing the signature");
  const db = env().DB;
  const row = await db.prepare("SELECT signer_email FROM signoffs WHERE id = ? AND session_id = ? AND revoked_at IS NULL").bind(String(b.signoff_id ?? ""), id).first<{ signer_email: string }>();
  if (!row) throw new HttpError(404, "Signature not found");
  if (row.signer_email !== user.email && user.role !== "admin") throw new HttpError(403, "Only the signer or an admin can withdraw this signature");
  await db.prepare("UPDATE signoffs SET revoked_at = datetime('now'), revoked_reason = ? WHERE id = ?").bind(reason, b.signoff_id).run();
  await audit(user.email, "signoff_revoked", "session", id, { signoff: b.signoff_id, reason });
  return Response.json({ ok: true });
});
