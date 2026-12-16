import { audit, env, handle, HttpError, readJson, requireUser } from "@/lib/server/context";
import { createSession, sessionCookie } from "@/lib/server/auth";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/server/password";

/** Change your own password (current password required). Signs out other devices. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { current, password } = await readJson<{ current?: unknown; password?: unknown }>(req);
  const db = env().DB;
  const row = await db.prepare("SELECT password_hash FROM users WHERE email = ?").bind(user.email).first<{ password_hash: string | null }>();
  if (row?.password_hash && !(typeof current === "string" && (await verifyPassword(current, row.password_hash)))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);
  await db.batch([
    db.prepare("UPDATE users SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE email = ?").bind(await hashPassword(password as string), user.email),
    db.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(user.email),
  ]);
  await audit(user.email, "password_set", "user", user.email, { via: "account_page" });
  const token = await createSession(user.email);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
