import { audit, env, handle, HttpError, readJson } from "@/lib/server/context";
import { createSession, LOCK_MINUTES, MAX_FAILED_LOGINS, sessionCookie } from "@/lib/server/auth";
import { hashPassword, verifyPassword } from "@/lib/server/password";

let dummyHash: Promise<string> | null = null;

/** E-mail + password sign-in. Locks the account for a while after repeated failures. */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ email?: unknown; password?: unknown }>(req);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || email.length > 254 || password.length > 200) throw new HttpError(400, "Enter your e-mail and password");

  const db = env().DB;
  const user = await db.prepare(
    "SELECT email, password_hash, failed_logins, CASE WHEN locked_until > datetime('now') THEN 1 ELSE 0 END AS locked FROM users WHERE email = ? AND active = 1",
  ).bind(email).first<{ email: string; password_hash: string | null; failed_logins: number; locked: number }>();

  if (user?.locked) throw new HttpError(429, `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`);

  // Same work whether or not the account exists, so response time does not reveal valid e-mails.
  const ok = await verifyPassword(password, user?.password_hash ?? (await (dummyHash ??= hashPassword("not-a-real-password"))));
  if (!user || !user.password_hash || !ok) {
    if (user) {
      const failed = user.failed_logins + 1;
      await db.prepare(
        `UPDATE users SET failed_logins = ?, locked_until = CASE WHEN ? >= ${MAX_FAILED_LOGINS} THEN datetime('now', '+${LOCK_MINUTES} minutes') ELSE locked_until END WHERE email = ?`,
      ).bind(failed >= MAX_FAILED_LOGINS ? 0 : failed, failed, user.email).run();
      await audit(user.email, "login_failed", "user", user.email, { locked: failed >= MAX_FAILED_LOGINS });
    }
    throw new HttpError(401, "Incorrect e-mail or password");
  }

  await db.prepare("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE email = ?").bind(user.email).run();
  const token = await createSession(user.email);
  await audit(user.email, "login", "user", user.email);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
