import { simplePassword } from "@/lib/accounts";
import { audit, env, handle, HttpError, readJson, requireUser, type Role } from "@/lib/server/context";
import { hashPassword, passwordProblem } from "@/lib/server/auth";

type Ctx = { params: Promise<{ email: string }> };
const ROLES: Role[] = ["admin", "surgeon", "staff"];

/** Admin: change role, activate/deactivate, or reset to a temporary password. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const admin = await requireUser(req, ["admin"]);
  const email = decodeURIComponent((await params).email).toLowerCase();
  const b = await readJson<{ role?: Role; active?: boolean; temp_password?: string; generate_password?: boolean }>(req);
  const e = env();
  const existing = await e.DB.prepare("SELECT email, username FROM users WHERE lower(email) = ? OR lower(username) = ?").bind(email, email).first<{ email: string; username: string | null }>();
  if (!existing) throw new HttpError(404, "User not found");
  const account = existing.email;
  if (account === admin.email && (b.active === false || (b.role && b.role !== "admin"))) throw new HttpError(400, "You cannot remove your own admin access");
  const stmts = [];
  let issued: string | null = null;
  if (b.role !== undefined) {
    if (!ROLES.includes(b.role)) throw new HttpError(400, "Invalid role");
    stmts.push(e.DB.prepare("UPDATE users SET role = ? WHERE email = ?").bind(b.role, account));
  }
  if (b.active !== undefined) {
    stmts.push(e.DB.prepare("UPDATE users SET active = ? WHERE email = ?").bind(b.active ? 1 : 0, account));
    if (!b.active) stmts.push(e.DB.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(account));
  }
  if (b.generate_password || b.temp_password !== undefined) {
    const password = b.generate_password ? simplePassword() : String(b.temp_password);
    const problem = passwordProblem(password);
    if (problem) throw new HttpError(400, problem);
    const { hash, salt } = await hashPassword(password);
    const mustChange = b.generate_password ? 0 : 1;
    stmts.push(e.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = ?, failed_logins = 0, locked_until = NULL WHERE email = ?").bind(hash, salt, mustChange, account));
    stmts.push(e.DB.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(account));
    if (b.generate_password) issued = password;
  }
  if (!stmts.length) throw new HttpError(400, "Nothing to change");
  await e.DB.batch(stmts);
  await audit(admin.email, "update", "user", account, { role: b.role, active: b.active, password_reset: b.temp_password !== undefined || !!b.generate_password });
  return Response.json({ ok: true, username: existing.username ?? account, ...(issued ? { password: issued } : {}) });
});
