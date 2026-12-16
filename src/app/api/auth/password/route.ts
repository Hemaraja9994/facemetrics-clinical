import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { hashPassword, passwordProblem, readCookie, sha256, SESSION_COOKIE, verifyPassword } from "@/lib/server/auth";

/** Change own password (also used to replace a temporary password). Signs out other devices. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, undefined, { allowPasswordChange: true });
  const b = await readJson<{ current?: string; next?: string }>(req);
  const e = env();
  const u = await e.DB.prepare("SELECT password_hash, password_salt FROM users WHERE email = ?").bind(user.email).first<{ password_hash: string | null; password_salt: string | null }>();
  if (!u?.password_hash || !u.password_salt || !(await verifyPassword(String(b.current ?? ""), u.password_hash, u.password_salt))) throw new HttpError(400, "Current password is incorrect");
  const problem = passwordProblem(b.next);
  if (problem) throw new HttpError(400, problem);
  if (b.next === b.current) throw new HttpError(400, "New password must be different");
  const { hash, salt } = await hashPassword(b.next as string);
  const keep = await sha256(readCookie(req, SESSION_COOKIE) ?? "");
  await e.DB.batch([
    e.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 0 WHERE email = ?").bind(hash, salt, user.email),
    e.DB.prepare("DELETE FROM auth_sessions WHERE email = ? AND token_hash <> ?").bind(user.email, keep),
  ]);
  await audit(user.email, "password_change", "user", user.email);
  return Response.json({ ok: true });
});
