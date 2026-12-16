import { audit, env, handle, HttpError, readJson } from "@/lib/server/context";
import { hashPassword, passwordProblem, safeEqual, startSession } from "@/lib/server/auth";

/**
 * First-time setup: an existing, active user who has never had a password can set one
 * using the one-time SETUP_CODE secret (set with `wrangler secret put SETUP_CODE`).
 * Once every account has a password this endpoint does nothing; delete the secret afterwards.
 */
/** Whether first-time setup is switched on, so the login page shows its link only then. */
export const GET = handle(async () =>
  Response.json({ enabled: (env().SETUP_CODE ?? "").length >= 12 }, { headers: { "Cache-Control": "no-store" } }));

export const POST = handle(async (req: Request) => {
  const b = await readJson<{ email?: string; code?: string; password?: string }>(req);
  const e = env();
  const code = e.SETUP_CODE ?? "";
  if (code.length < 12) throw new HttpError(403, "First-time setup is not enabled");
  if (!safeEqual(String(b.code ?? ""), code)) throw new HttpError(403, "Setup code is incorrect");
  const problem = passwordProblem(b.password);
  if (problem) throw new HttpError(400, problem);
  const email = String(b.email ?? "").trim().toLowerCase();
  const u = await e.DB.prepare("SELECT email FROM users WHERE email = ? AND active = 1 AND password_hash IS NULL").bind(email).first();
  if (!u) throw new HttpError(403, "This account cannot use first-time setup");
  const { hash, salt } = await hashPassword(b.password as string);
  await e.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 0, failed_logins = 0, locked_until = NULL WHERE email = ?").bind(hash, salt, email).run();
  await audit(email, "password_setup", "user", email);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await startSession(email) } });
});
