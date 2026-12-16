import { audit, env, handle, HttpError, readJson } from "@/lib/server/context";
import { LOCK_MINUTES, MAX_FAILED, startSession, verifyPassword } from "@/lib/server/auth";

interface Row { email: string; password_hash: string | null; password_salt: string | null; failed_logins: number; locked_until: string | null; must_change_password: number }

/** Email + password sign-in. Same error for unknown email and wrong password. Locks for 15 min after 5 failures. */
export const POST = handle(async (req: Request) => {
  const b = await readJson<{ email?: string; password?: string }>(req);
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  if (!email || !password) throw new HttpError(400, "Email and password required");
  const e = env();
  const u = await e.DB.prepare("SELECT email, password_hash, password_salt, failed_logins, locked_until, must_change_password FROM users WHERE email = ? AND active = 1").bind(email).first<Row>();
  if (u?.locked_until && u.locked_until > new Date().toISOString()) throw new HttpError(429, `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`);
  const ok = !!(u?.password_hash && u.password_salt && (await verifyPassword(password, u.password_hash, u.password_salt)));
  if (!ok) {
    if (u) {
      const fails = u.failed_logins + 1;
      const lock = fails >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
      await e.DB.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE email = ?").bind(lock ? 0 : fails, lock, email).run();
      await audit(email, "login_failed", "user", email, lock ? { locked: true } : undefined);
    }
    throw new HttpError(401, "Email or password is incorrect");
  }
  await e.DB.prepare("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE email = ?").bind(email).run();
  await audit(email, "login", "user", email);
  return Response.json({ ok: true, mustChangePassword: !!u!.must_change_password }, { headers: { "Set-Cookie": await startSession(email) } });
});
