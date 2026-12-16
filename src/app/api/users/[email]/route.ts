import { audit, env, handle, HttpError, readJson, requireUser, type Role } from "@/lib/server/context";
import { hashPassword, passwordProblem } from "@/lib/server/auth";

type Ctx = { params: Promise<{ email: string }> };
const ROLES: Role[] = ["admin", "surgeon", "staff"];

/** Admin: change role, activate/deactivate, or reset to a temporary password. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const admin = await requireUser(req, ["admin"]);
  const email = decodeURIComponent((await params).email).toLowerCase();
  const b = await readJson<{ role?: Role; active?: boolean; temp_password?: string }>(req);
  const e = env();
  if (!(await e.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first())) throw new HttpError(404, "User not found");
  if (email === admin.email && (b.active === false || (b.role && b.role !== "admin"))) throw new HttpError(400, "You cannot remove your own admin access");
  const stmts = [];
  if (b.role !== undefined) {
    if (!ROLES.includes(b.role)) throw new HttpError(400, "Invalid role");
    stmts.push(e.DB.prepare("UPDATE users SET role = ? WHERE email = ?").bind(b.role, email));
  }
  if (b.active !== undefined) {
    stmts.push(e.DB.prepare("UPDATE users SET active = ? WHERE email = ?").bind(b.active ? 1 : 0, email));
    if (!b.active) stmts.push(e.DB.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(email));
  }
  if (b.temp_password !== undefined) {
    const problem = passwordProblem(b.temp_password);
    if (problem) throw new HttpError(400, problem);
    const { hash, salt } = await hashPassword(b.temp_password);
    stmts.push(e.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 1, failed_logins = 0, locked_until = NULL WHERE email = ?").bind(hash, salt, email));
    stmts.push(e.DB.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(email));
  }
  if (!stmts.length) throw new HttpError(400, "Nothing to change");
  await e.DB.batch(stmts);
  await audit(admin.email, "update", "user", email, { role: b.role, active: b.active, password_reset: b.temp_password !== undefined });
  return Response.json({ ok: true });
});
