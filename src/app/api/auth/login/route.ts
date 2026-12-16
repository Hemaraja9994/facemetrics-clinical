import { audit, env, handle, HttpError, readJson } from "@/lib/server/context";
import { LOCK_MINUTES, MAX_FAILED, startSession, verifyPassword } from "@/lib/server/auth";

interface Row { email: string; username: string | null; password_hash: string | null; password_salt: string | null; failed_logins: number; locked_until: string | null; must_change_password: number }

/** Email, username, and password sign-in. Same error for an unknown account and a wrong password. Locks for 15 min after 5 failures. */
export const POST = handle(async (req: Request) => {
  const b = await readJson<{ email?: string; username?: string; password?: string }>(req);
  const id = String(b.email ?? b.username ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  if (!id || !password) throw new HttpError(400, "Email or username and password required");
  const e = env();
  const found = await e.DB.prepare(
    "SELECT email, username, password_hash, password_salt, failed_logins, locked_until, must_change_password FROM users WHERE active = 1 AND (lower(email) = ? OR lower(username) = ?)",
  ).bind(id, id).all<Row>();
  const list = found.results ?? [];
  const u = list.find((row) => row.email.toLowerCase() === id) ?? list.find((row) => (row.username ?? "").toLowerCase() === id) ?? null;
  if (u?.locked_until && u.locked_until > new Date().toISOString()) throw new HttpError(429, `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`);
  const ok = !!(u?.password_hash && u.password_salt && (await verifyPassword(password, u.password_hash, u.password_salt)));
  if (!ok) {
    if (u) {
      const fails = u.failed_logins + 1;
      const lock = fails >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
      await e.DB.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE email = ?").bind(lock ? 0 : fails, lock, u.email).run();
      await audit(u.email, "login_failed", "user", u.email, lock ? { locked: true } : undefined);
    }
    throw new HttpError(401, "Email, username or password is incorrect");
  }
  await e.DB.prepare("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE email = ?").bind(u!.email).run();
  await audit(u!.email, "login", "user", u!.email);
  return Response.json({ ok: true, mustChangePassword: !!u!.must_change_password }, { headers: { "Set-Cookie": await startSession(u!.email) } });
});
